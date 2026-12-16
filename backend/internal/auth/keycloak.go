// Package auth wraps Keycloak: token grants, user administration and access
// token validation. No password is ever stored by the application.
package auth

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/travelista/backend/internal/config"
)

// Sentinel errors translated by the HTTP layer into meaningful responses.
var (
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrUserExists         = errors.New("user already exists")
	ErrUserNotFound       = errors.New("user not found")
	ErrEmailUnavailable   = errors.New("email delivery is not configured")
	ErrUnavailable        = errors.New("identity provider unavailable")
	ErrInvalidToken       = errors.New("invalid or expired token")
)

// TokenSet is what the login/refresh endpoints return.
type TokenSet struct {
	AccessToken      string
	RefreshToken     string
	ExpiresIn        int
	RefreshExpiresIn int
	TokenType        string
}

// Profile is the subset of the access token we keep for the application user.
type Profile struct {
	Subject       string
	Email         string
	Name          string
	EmailVerified bool
	Username      string
}

// Session is a Keycloak login session shown in the account page.
type Session struct {
	ID         string    `json:"id"`
	IPAddress  string    `json:"ipAddress"`
	Start      time.Time `json:"start"`
	LastAccess time.Time `json:"lastAccess"`
	Clients    []string  `json:"clients"`
}

// UnmarshalJSON accepts the Keycloak admin representation, where start and
// lastAccess are milliseconds since the epoch (some versions emit strings).
func (s *Session) UnmarshalJSON(data []byte) error {
	var raw struct {
		ID         string          `json:"id"`
		IPAddress  string          `json:"ipAddress"`
		Start      json.RawMessage `json:"start"`
		LastAccess json.RawMessage `json:"lastAccess"`
		Clients    []string        `json:"clients"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	s.ID = raw.ID
	s.IPAddress = raw.IPAddress
	s.Clients = raw.Clients
	s.Start = keycloakTime(raw.Start)
	s.LastAccess = keycloakTime(raw.LastAccess)
	return nil
}

func keycloakTime(raw json.RawMessage) time.Time {
	if len(raw) == 0 || string(raw) == "null" {
		return time.Time{}
	}
	var asString string
	if err := json.Unmarshal(raw, &asString); err == nil {
		if parsed, err := time.Parse(time.RFC3339Nano, asString); err == nil {
			return parsed
		}
		return time.Time{}
	}
	var millis int64
	if err := json.Unmarshal(raw, &millis); err != nil || millis <= 0 {
		return time.Time{}
	}
	if millis < 1_000_000_000_000 { // seconds, not milliseconds
		millis *= 1000
	}
	return time.UnixMilli(millis)
}

// Service is the reusable Keycloak client used by the auth endpoints.
type Service struct {
	cfg  config.Keycloak
	http *http.Client

	mu         sync.Mutex
	adminToken string
	adminExp   time.Time

	keys keyCache
}

// NewService builds the Keycloak client.
func NewService(cfg config.Keycloak) *Service {
	return &Service{
		cfg:  cfg,
		http: &http.Client{Timeout: 15 * time.Second},
	}
}

func (s *Service) tokenURL() string {
	return fmt.Sprintf("%s/realms/%s/protocol/openid-connect/token", s.cfg.URL, s.cfg.Realm)
}

func (s *Service) adminURL(path string) string {
	return fmt.Sprintf("%s/admin/realms/%s%s", s.cfg.URL, s.cfg.Realm, path)
}

func (s *Service) logoutURL() string {
	return fmt.Sprintf("%s/realms/%s/protocol/openid-connect/logout", s.cfg.URL, s.cfg.Realm)
}

func splitName(fullName string) (string, string) {
	parts := strings.Fields(strings.TrimSpace(fullName))
	switch len(parts) {
	case 0:
		return "", ""
	case 1:
		return parts[0], ""
	default:
		return parts[0], strings.Join(parts[1:], " ")
	}
}

func lastPathSegment(location string) string {
	if location == "" {
		return ""
	}
	parts := strings.Split(strings.TrimRight(location, "/"), "/")
	return parts[len(parts)-1]
}

func str(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}

func boolClaim(v any) bool {
	b, _ := v.(bool)
	return b
}
