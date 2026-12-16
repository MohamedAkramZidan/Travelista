package auth

import (
	"context"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// ValidateToken verifies the access token signature with the realm JWKS and
// returns its profile.
func (s *Service) ValidateToken(ctx context.Context, raw string) (*Profile, error) {
	claims := jwt.MapClaims{}
	parser := jwt.NewParser(jwt.WithValidMethods([]string{"RS256"}))
	token, err := parser.ParseWithClaims(raw, claims, s.keyFunc(ctx))
	if err != nil || !token.Valid {
		return nil, ErrInvalidToken
	}
	if exp, err := claims.GetExpirationTime(); err != nil || exp == nil || time.Now().After(exp.Time) {
		return nil, ErrInvalidToken
	}
	if iss, err := claims.GetIssuer(); err != nil || !strings.HasSuffix(iss, "/realms/"+s.cfg.Realm) {
		return nil, ErrInvalidToken
	}
	if s.cfg.Audience != "" && !audienceContains(claims, s.cfg.Audience) {
		return nil, ErrInvalidToken
	}
	return &Profile{
		Subject:       str(claims["sub"]),
		Email:         str(claims["email"]),
		Name:          str(claims["name"]),
		Username:      str(claims["preferred_username"]),
		EmailVerified: boolClaim(claims["email_verified"]),
	}, nil
}

func (s *Service) keyFunc(ctx context.Context) jwt.Keyfunc {
	return func(token *jwt.Token) (any, error) {
		kid, _ := token.Header["kid"].(string)
		return s.publicKey(ctx, kid)
	}
}

func audienceContains(claims jwt.MapClaims, want string) bool {
	aud, err := claims.GetAudience()
	if err != nil {
		return false
	}
	for _, a := range aud {
		if a == want {
			return true
		}
	}
	return false
}
