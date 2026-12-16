package auth

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
)

// Register creates the Keycloak user and returns its subject id.
func (s *Service) Register(ctx context.Context, email, password, fullName string) (string, error) {
	token, err := s.adminAccessToken(ctx)
	if err != nil {
		return "", err
	}

	firstName, lastName := splitName(fullName)
	payload := map[string]any{
		"username":      email,
		"email":         email,
		"firstName":     firstName,
		"lastName":      lastName,
		"enabled":       true,
		"emailVerified": true,
		"credentials": []map[string]any{{
			"type":      "password",
			"value":     password,
			"temporary": false,
		}},
	}
	body, err := s.adminJSON(ctx, token, http.MethodPost, s.adminURL("/users"), payload)
	if err != nil {
		return "", err
	}

	// Keycloak returns the new id in the Location header; the body is empty.
	id := lastPathSegment(body.location)
	if id == "" {
		if user, findErr := s.findUserByEmail(ctx, token, email); findErr == nil {
			id = user.ID
		}
	}
	if id == "" {
		return "", ErrUnavailable
	}
	return id, nil
}

// UserByEmail returns the Keycloak id for an email address.
func (s *Service) UserByEmail(ctx context.Context, email string) (string, error) {
	token, err := s.adminAccessToken(ctx)
	if err != nil {
		return "", err
	}
	user, err := s.findUserByEmail(ctx, token, email)
	if err != nil {
		return "", err
	}
	return user.ID, nil
}

// SetPassword sets a new password for a Keycloak user.
func (s *Service) SetPassword(ctx context.Context, userID, password string) error {
	token, err := s.adminAccessToken(ctx)
	if err != nil {
		return err
	}
	_, err = s.adminJSON(ctx, token, http.MethodPut,
		s.adminURL("/users/"+url.PathEscape(userID)+"/reset-password"),
		map[string]any{"type": "password", "value": password, "temporary": false})
	if errors.Is(err, errNotFound) {
		return ErrUserNotFound
	}
	return err
}

// SendResetEmail asks Keycloak to email a password-reset action link.
func (s *Service) SendResetEmail(ctx context.Context, email string) error {
	token, err := s.adminAccessToken(ctx)
	if err != nil {
		return err
	}
	user, err := s.findUserByEmail(ctx, token, email)
	if errors.Is(err, ErrUserNotFound) {
		// Do not leak whether the address exists.
		return nil
	}
	if err != nil {
		return err
	}
	_, err = s.adminJSON(ctx, token, http.MethodPut,
		s.adminURL("/users/"+url.PathEscape(user.ID)+"/execute-actions-email?lifespan=900"),
		[]string{"UPDATE_PASSWORD"})
	if errors.Is(err, errServerFailure) {
		return ErrEmailUnavailable
	}
	return err
}

// ChangePassword verifies the current password and then sets the new one.
func (s *Service) ChangePassword(ctx context.Context, email, current, next string) error {
	if _, err := s.Login(ctx, email, current); err != nil {
		return err
	}
	id, err := s.UserByEmail(ctx, email)
	if err != nil {
		return err
	}
	return s.SetPassword(ctx, id, next)
}

// Sessions lists the active Keycloak sessions of a user.
func (s *Service) Sessions(ctx context.Context, userID string) ([]Session, error) {
	token, err := s.adminAccessToken(ctx)
	if err != nil {
		return nil, err
	}
	resp, err := s.adminJSON(ctx, token, http.MethodGet,
		s.adminURL("/users/"+url.PathEscape(userID)+"/sessions"), nil)
	if err != nil {
		return nil, err
	}
	var sessions []Session
	if err := json.Unmarshal(resp.body, &sessions); err != nil {
		var raw []map[string]any
		if json.Unmarshal(resp.body, &raw) == nil {
			for _, item := range raw {
				sessions = append(sessions, Session{
					ID:        str(item["id"]),
					IPAddress: str(item["ipAddress"]),
				})
			}
			return sessions, nil
		}
		return nil, ErrUnavailable
	}
	return sessions, nil
}
