package auth_test

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/config"
)

// testRealm serves a JWKS document and issues tokens signed with a local key.
type testRealm struct {
	server *httptest.Server
	key    *rsa.PrivateKey
	kid    string
}

func newTestRealm(t *testing.T) *testRealm {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatalf("generate key: %v", err)
	}
	realm := &testRealm{key: key, kid: "test-kid"}

	mux := http.NewServeMux()
	mux.HandleFunc("/realms/travelista-realm/protocol/openid-connect/certs", func(w http.ResponseWriter, _ *http.Request) {
		jwks := map[string]any{
			"keys": []map[string]any{{
				"kid": realm.kid,
				"kty": "RSA",
				"alg": "RS256",
				"use": "sig",
				"n":   base64.RawURLEncoding.EncodeToString(key.N.Bytes()),
				"e":   base64.RawURLEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes()),
			}},
		}
		_ = json.NewEncoder(w).Encode(jwks)
	})
	mux.HandleFunc("/realms/travelista-realm/protocol/openid-connect/token", func(w http.ResponseWriter, r *http.Request) {
		if err := r.ParseForm(); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		switch r.Form.Get("grant_type") {
		case "password":
			if r.Form.Get("password") != "correct" {
				w.WriteHeader(http.StatusUnauthorized)
				_, _ = w.Write([]byte(`{"error":"invalid_grant"}`))
				return
			}
			realm.writeTokens(w, realm.mint(t, "11111111-1111-4111-8111-111111111111", "user@example.com"))
		case "refresh_token":
			if r.Form.Get("refresh_token") != "good-refresh" {
				w.WriteHeader(http.StatusBadRequest)
				_, _ = w.Write([]byte(`{"error":"invalid_grant"}`))
				return
			}
			realm.writeTokens(w, realm.mint(t, "11111111-1111-4111-8111-111111111111", "user@example.com"))
		case "client_credentials":
			realm.writeTokens(w, realm.mint(t, "service-account", "svc@example.com"))
		default:
			w.WriteHeader(http.StatusBadRequest)
		}
	})
	// The master administrator token used by KEYCLOAK_ADMIN_MODE=password.
	mux.HandleFunc("/realms/master/protocol/openid-connect/token", func(w http.ResponseWriter, r *http.Request) {
		if err := r.ParseForm(); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if r.Form.Get("grant_type") != "password" || r.Form.Get("password") != "Admin123" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		realm.writeTokens(w, realm.mint(t, "admin", "admin@example.com"))
	})
	mux.HandleFunc("/admin/realms/travelista-realm/users", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			if r.URL.Query().Get("email") == "missing@example.com" {
				_, _ = w.Write([]byte(`[]`))
				return
			}
			_, _ = w.Write([]byte(`[{"id":"22222222-2222-4222-8222-222222222222","email":"user@example.com"}]`))
			return
		}
		w.Header().Set("Location", realm.server.URL+"/admin/realms/travelista-realm/users/22222222-2222-4222-8222-222222222222")
		w.WriteHeader(http.StatusCreated)
	})
	mux.HandleFunc("/admin/realms/travelista-realm/users/22222222-2222-4222-8222-222222222222/reset-password", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("/admin/realms/travelista-realm/users/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("email") == "missing@example.com" {
			_, _ = w.Write([]byte(`[]`))
			return
		}
		_, _ = w.Write([]byte(`[{"id":"22222222-2222-4222-8222-222222222222","email":"user@example.com"}]`))
	})

	realm.server = httptest.NewServer(mux)
	t.Cleanup(realm.server.Close)
	return realm
}

func (r *testRealm) mint(t *testing.T, subject, email string) string {
	t.Helper()
	claims := jwt.MapClaims{
		"sub":            subject,
		"email":          email,
		"name":           "Test User",
		"email_verified": true,
		"iss":            r.server.URL + "/realms/travelista-realm",
		"aud":            "travelista-app",
		"exp":            time.Now().Add(5 * time.Minute).Unix(),
		"iat":            time.Now().Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	token.Header["kid"] = r.kid
	signed, err := token.SignedString(r.key)
	if err != nil {
		t.Fatalf("sign: %v", err)
	}
	return signed
}

func (r *testRealm) writeTokens(w http.ResponseWriter, access string) {
	_ = json.NewEncoder(w).Encode(map[string]any{
		"access_token":       access,
		"refresh_token":      "good-refresh",
		"expires_in":         300,
		"refresh_expires_in": 1800,
		"token_type":         "Bearer",
	})
}

func newService(t *testing.T, realm *testRealm) *auth.Service {
	t.Helper()
	return auth.NewService(config.Keycloak{
		URL:               realm.server.URL,
		Realm:             "travelista-realm",
		ClientID:          "travelista-client",
		ClientSecret:      "secret",
		AdminClientID:     "travelista-admin-client",
		AdminClientSecret: "admin-secret",
		Audience:          "travelista-app",
		AdminMode:         "password",
		AdminUsername:     "admin",
		AdminPassword:     "Admin123",
	})
}

func TestLoginAndValidate(t *testing.T) {
	realm := newTestRealm(t)
	service := newService(t, realm)

	if _, err := service.Login(context.Background(), "user@example.com", "wrong"); err != auth.ErrInvalidCredentials {
		t.Fatalf("wrong password: got %v, want ErrInvalidCredentials", err)
	}

	tokens, err := service.Login(context.Background(), "user@example.com", "correct")
	if err != nil {
		t.Fatalf("login: %v", err)
	}
	profile, err := service.ValidateToken(context.Background(), tokens.AccessToken)
	if err != nil {
		t.Fatalf("validate: %v", err)
	}
	if profile.Subject != "11111111-1111-4111-8111-111111111111" || profile.Email != "user@example.com" {
		t.Fatalf("unexpected profile: %+v", profile)
	}
}

func TestValidateRejectsBadTokens(t *testing.T) {
	realm := newTestRealm(t)
	service := newService(t, realm)

	if _, err := service.ValidateToken(context.Background(), "not-a-jwt"); err != auth.ErrInvalidToken {
		t.Fatalf("garbage token: got %v", err)
	}

	// Token signed by another key must fail signature validation.
	other, _ := rsa.GenerateKey(rand.Reader, 2048)
	claims := jwt.MapClaims{
		"sub": "x", "iss": realm.server.URL + "/realms/travelista-realm",
		"aud": "travelista-app", "exp": time.Now().Add(time.Minute).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	token.Header["kid"] = realm.kid
	foreign, _ := token.SignedString(other)
	if _, err := service.ValidateToken(context.Background(), foreign); err != auth.ErrInvalidToken {
		t.Fatalf("forged token: got %v", err)
	}
}

func TestRefresh(t *testing.T) {
	realm := newTestRealm(t)
	service := newService(t, realm)

	tokens, err := service.Refresh(context.Background(), "good-refresh")
	if err != nil {
		t.Fatalf("refresh: %v", err)
	}
	if tokens.AccessToken == "" {
		t.Fatal("expected an access token")
	}
	if _, err := service.Refresh(context.Background(), "bad-refresh"); err != auth.ErrInvalidToken {
		t.Fatalf("bad refresh: got %v", err)
	}
}

func TestRegisterReturnsSubject(t *testing.T) {
	realm := newTestRealm(t)
	service := newService(t, realm)

	id, err := service.Register(context.Background(), "user@example.com", "password123", "Test User")
	if err != nil {
		t.Fatalf("register: %v", err)
	}
	if id != "22222222-2222-4222-8222-222222222222" {
		t.Fatalf("unexpected subject: %q", id)
	}
}

func TestEmailLookup(t *testing.T) {
	realm := newTestRealm(t)
	service := newService(t, realm)

	if _, err := service.UserByEmail(context.Background(), "missing@example.com"); err != auth.ErrUserNotFound {
		t.Fatalf("missing user: got %v", err)
	}
	if err := service.SendResetEmail(context.Background(), "missing@example.com"); err != nil {
		t.Fatalf("missing reset must not leak the address: %v", err)
	}
}
