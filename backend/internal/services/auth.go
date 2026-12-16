package services

import (
	"context"
	"fmt"
	"time"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/models"
)

type AuthService struct {
	auth  *auth.Service
	users *UserService
}

func NewAuthService(authService *auth.Service, users *UserService) *AuthService {
	return &AuthService{auth: authService, users: users}
}

func (s *AuthService) Register(ctx context.Context, email, password, fullName string) (*dto.SessionResponse, error) {
	if _, err := s.auth.Register(ctx, email, password, fullName); err != nil {
		return nil, err
	}
	tokens, err := s.auth.Login(ctx, email, password)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrSignInAfterRegistration, err)
	}
	return s.session(ctx, tokens)
}

func (s *AuthService) Login(ctx context.Context, email, password string) (*dto.SessionResponse, error) {
	tokens, err := s.auth.Login(ctx, email, password)
	if err != nil {
		return nil, err
	}
	return s.session(ctx, tokens)
}

func (s *AuthService) Refresh(ctx context.Context, refreshToken string) (*dto.SessionResponse, error) {
	tokens, err := s.auth.Refresh(ctx, refreshToken)
	if err != nil {
		return nil, err
	}
	return s.session(ctx, tokens)
}

func (s *AuthService) Logout(ctx context.Context, refreshToken string) error {
	return s.auth.Logout(ctx, refreshToken)
}

func (s *AuthService) ChangePassword(ctx context.Context, email, current, next string) error {
	return s.auth.ChangePassword(ctx, email, current, next)
}

func (s *AuthService) ResetPassword(ctx context.Context, email string) error {
	return s.auth.SendResetEmail(ctx, email)
}

func (s *AuthService) session(ctx context.Context, tokens *auth.TokenSet) (*dto.SessionResponse, error) {
	profile, err := s.auth.ValidateToken(ctx, tokens.AccessToken)
	if err != nil {
		return nil, ErrUnusableToken
	}
	user, err := s.users.EnsureUser(ctx, profile)
	if err != nil {
		return nil, ErrUserSync
	}

	expiresIn := tokens.ExpiresIn
	if expiresIn <= 0 {
		expiresIn = 300
	}
	return &dto.SessionResponse{
		User:         dto.ToUserResponse(user),
		AccessToken:  tokens.AccessToken,
		RefreshToken: tokens.RefreshToken,
		ExpiresIn:    expiresIn,
		ExpiresAt:    time.Now().Add(time.Duration(expiresIn) * time.Second).UTC(),
		Provider:     "keycloak",
	}, nil
}

func (s *AuthService) ListSessions(ctx context.Context, user *models.User) ([]dto.SessionItem, error) {
	if user.KeycloakUserID == nil {
		return []dto.SessionItem{}, nil
	}
	sessions, err := s.auth.Sessions(ctx, user.KeycloakUserID.String())
	if err != nil {
		return nil, err
	}
	out := make([]dto.SessionItem, 0, len(sessions))
	for i, session := range sessions {
		out = append(out, dto.SessionItem{
			ID:         session.ID,
			DeviceName: "Keycloak session",
			Location:   session.IPAddress,
			LastActive: session.LastAccess,
			IsCurrent:  i == 0,
		})
	}
	return out, nil
}
