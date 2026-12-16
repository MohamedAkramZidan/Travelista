package auth

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type adminResponse struct {
	status   int
	body     []byte
	location string
}

var (
	errNotFound      = errors.New("not found")
	errServerFailure = errors.New("server failure")
)

func (s *Service) masterTokenURL() string {
	return s.cfg.URL + "/realms/master/protocol/openid-connect/token"
}

func (s *Service) adminAccessToken(ctx context.Context) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.adminToken != "" && time.Now().Before(s.adminExp) {
		return s.adminToken, nil
	}

	var form url.Values
	if s.cfg.AdminMode == "service_account" {
		form = url.Values{
			"grant_type":    {"client_credentials"},
			"client_id":     {s.cfg.AdminClientID},
			"client_secret": {s.cfg.AdminClientSecret},
		}
	} else {
		// Some Keycloak versions reject realm-client-role tokens on the admin
		// API; the master administrator is the portable option.
		form = url.Values{
			"grant_type": {"password"},
			"client_id":  {"admin-cli"},
			"username":   {s.cfg.AdminUsername},
			"password":   {s.cfg.AdminPassword},
		}
	}
	endpoint := s.tokenURL()
	if s.cfg.AdminMode != "service_account" {
		endpoint = s.masterTokenURL()
	}
	tokens, err := s.tokenRequestURL(ctx, endpoint, form, ErrUnavailable)
	if err != nil {
		return "", err
	}
	lifetime := time.Duration(tokens.ExpiresIn) * time.Second
	if lifetime <= 0 {
		lifetime = time.Minute
	}
	s.adminToken = tokens.AccessToken
	// Refresh a little early to avoid using a token that expires mid-request.
	s.adminExp = time.Now().Add(lifetime - 15*time.Second)
	return s.adminToken, nil
}

func (s *Service) findUserByEmail(ctx context.Context, token, email string) (*struct{ ID string }, error) {
	resp, err := s.adminJSON(ctx, token, http.MethodGet,
		s.adminURL("/users?exact=true&email="+url.QueryEscape(email)), nil)
	if err != nil {
		return nil, err
	}
	var users []struct {
		ID    string `json:"id"`
		Email string `json:"email"`
	}
	if err := json.Unmarshal(resp.body, &users); err != nil {
		return nil, ErrUnavailable
	}
	for _, u := range users {
		if strings.EqualFold(u.Email, email) {
			return &struct{ ID string }{ID: u.ID}, nil
		}
	}
	return nil, ErrUserNotFound
}

func (s *Service) adminJSON(ctx context.Context, token, method, endpoint string, payload any) (*adminResponse, error) {
	var reader io.Reader
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			return nil, ErrUnavailable
		}
		reader = strings.NewReader(string(raw))
	}
	req, err := http.NewRequestWithContext(ctx, method, endpoint, reader)
	if err != nil {
		return nil, ErrUnavailable
	}
	req.Header.Set("Authorization", "Bearer "+token)
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := s.http.Do(req)
	if err != nil {
		return nil, ErrUnavailable
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))

	switch {
	case resp.StatusCode >= 200 && resp.StatusCode < 300:
		return &adminResponse{status: resp.StatusCode, body: body, location: resp.Header.Get("Location")}, nil
	case resp.StatusCode == http.StatusConflict:
		return nil, ErrUserExists
	case resp.StatusCode == http.StatusNotFound:
		return nil, errNotFound
	case resp.StatusCode >= 500:
		return nil, errServerFailure
	case resp.StatusCode == http.StatusBadRequest:
		return nil, ErrInvalidCredentials
	default:
		return nil, ErrUnavailable
	}
}
