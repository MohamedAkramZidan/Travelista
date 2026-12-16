package api_test

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/api"
	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/config"
	"github.com/travelista/backend/internal/database"
)

// These tests need a running CockroachDB cluster. They are skipped when
// TEST_DATABASE_URL is not set:
//
//	TEST_DATABASE_URL='postgresql://root@localhost:26257,localhost:26258,localhost:26259/travelista?sslmode=disable' go test ./internal/api
const defaultDatabaseURL = "postgresql://root@localhost:26257,localhost:26258,localhost:26259/travelista?sslmode=disable"

type harness struct {
	t        *testing.T
	app      *fiber.App
	db       *gorm.DB
	key      *rsa.PrivateKey
	kid      string
	idp      string
	users    []uuid.UUID
	cleanups []func()
}

func newHarness(t *testing.T) *harness {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		url = defaultDatabaseURL
	}

	dbCfg := config.Database{
		URL:             url,
		ConnectTimeout:  5 * time.Second,
		MaxConns:        10,
		MinConns:        1,
		MaxConnLifetime: time.Minute,
		MaxConnIdleTime: time.Minute,
		HealthCheck:     time.Minute,
		MaxRetries:      4,
		BaseDelay:       5 * time.Millisecond,
		MaxDelay:        50 * time.Millisecond,
	}
	db, err := database.Open(context.Background(), dbCfg)
	if err != nil {
		if os.Getenv("TEST_DATABASE_URL") != "" {
			t.Fatalf("CockroachDB is required but unreachable: %v", err)
		}
		t.Skipf("CockroachDB is not available: %v", err)
	}

	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatalf("generate key: %v", err)
	}
	h := &harness{t: t, db: db, key: key, kid: "itest"}

	// Minimal identity provider: only JWKS is needed, tokens are minted here.
	mux := http.NewServeMux()
	mux.HandleFunc("/realms/travelista-realm/protocol/openid-connect/certs", func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{
			"keys": []map[string]any{{
				"kid": h.kid, "kty": "RSA", "alg": "RS256", "use": "sig",
				"n": base64.RawURLEncoding.EncodeToString(key.N.Bytes()),
				"e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes()),
			}},
		})
	})
	idp := httptest.NewServer(mux)
	h.idp = idp.URL
	t.Cleanup(idp.Close)

	cfg := &config.Config{
		Environment: "test",
		CORSOrigins: []string{"http://localhost:5173"},
		Database:    dbCfg,
		Keycloak: config.Keycloak{
			URL: idp.URL, Realm: "travelista-realm", Audience: "travelista-app",
			ClientID: "travelista-client", ClientSecret: "secret",
			AdminClientID: "travelista-admin-client", AdminClientSecret: "secret",
		},
		Payment: config.Payment{
			Provider: "mock", WebhookSecret: "itest-webhook-secret", CheckoutTTL: 15 * time.Minute,
		},
	}
	h.app = api.New(cfg, db, database.NewTxManager(db, dbCfg), auth.NewService(cfg.Keycloak)).Router()

	t.Cleanup(h.cleanup)
	return h
}

func (h *harness) cleanup() {
	if len(h.users) == 0 {
		return
	}
	// h.users holds the Keycloak subjects; the application rows use their own id.
	var ids []uuid.UUID
	if err := h.db.Raw("SELECT id FROM users WHERE keycloak_user_id IN ?", h.users).Scan(&ids).Error; err != nil {
		h.t.Logf("cleanup: could not resolve test users: %v", err)
		return
	}
	for _, user := range ids {
		steps := []string{
			`DELETE FROM payment_events WHERE payment_id IN (SELECT payment_id FROM payments WHERE user_id = ?)`,
			`DELETE FROM idempotency_keys WHERE user_id = ?`,
			`DELETE FROM flight_bookings WHERE order_id IN (SELECT order_id FROM orders WHERE user_id = ?)`,
			`DELETE FROM room_bookings WHERE order_id IN (SELECT order_id FROM orders WHERE user_id = ?)`,
			`DELETE FROM payments WHERE user_id = ?`,
			`DELETE FROM passengers WHERE user_id = ?`,
			`DELETE FROM orders WHERE user_id = ?`,
			`DELETE FROM travel_documents WHERE user_id = ?`,
			`DELETE FROM users WHERE id = ?`,
		}
		for _, stmt := range steps {
			if err := h.db.Exec(stmt, user).Error; err != nil {
				h.t.Logf("cleanup %q failed: %v", stmt, err)
			}
		}
	}
}

// token mints a valid access token for a fresh user and registers the user id
// for cleanup after its first request.
func (h *harness) token(subject uuid.UUID, email string) string {
	claims := jwt.MapClaims{
		"sub":            subject.String(),
		"email":          email,
		"name":           "Integration User",
		"email_verified": true,
		"iss":            h.idpURL() + "/realms/travelista-realm",
		"aud":            "travelista-app",
		"exp":            time.Now().Add(10 * time.Minute).Unix(),
		"iat":            time.Now().Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	token.Header["kid"] = h.kid
	signed, err := token.SignedString(h.key)
	if err != nil {
		h.t.Fatalf("sign token: %v", err)
	}
	return signed
}

func (h *harness) idpURL() string { return h.idp }

func (h *harness) do(method, path string, body any, token, idemKey string) (*http.Response, envelope) {
	h.t.Helper()
	var payload []byte
	if body != nil {
		var err error
		payload, err = json.Marshal(body)
		if err != nil {
			h.t.Fatalf("marshal body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if idemKey != "" {
		req.Header.Set("Idempotency-Key", idemKey)
	}
	resp, err := h.app.Test(req, 30000)
	if err != nil {
		h.t.Fatalf("%s %s: %v", method, path, err)
	}
	var env envelope
	if err := json.NewDecoder(resp.Body).Decode(&env); err != nil {
		h.t.Fatalf("%s %s: response is not JSON: %v", method, path, err)
	}
	if env.StatusCode != resp.StatusCode {
		h.t.Fatalf("%s %s: statusCode %d != HTTP %d", method, path, env.StatusCode, resp.StatusCode)
	}
	if resp.StatusCode == http.StatusNoContent {
		h.t.Fatalf("%s %s returned 204", method, path)
	}
	return resp, env
}

type envelope struct {
	IsSuccess  bool            `json:"isSuccess"`
	StatusCode int             `json:"statusCode"`
	Data       json.RawMessage `json:"data"`
	Message    string          `json:"message"`
	Meta       *struct {
		Page       int `json:"page"`
		Limit      int `json:"limit"`
		Total      int `json:"total"`
		TotalPages int `json:"totalPages"`
	} `json:"meta"`
}

func (h *harness) newUser() (uuid.UUID, string, string) {
	id := uuid.New()
	email := "it-" + id.String() + "@travelista.test"
	h.users = append(h.users, id)
	return id, email, h.token(id, email)
}

func (h *harness) freeSeat() uuid.UUID {
	h.t.Helper()
	var row struct {
		FlightSeatID uuid.UUID `gorm:"column:flight_seat_id"`
	}
	err := h.db.Raw(`
		SELECT s.flight_seat_id FROM flight_seats s
		WHERE NOT EXISTS (
			SELECT 1 FROM flight_bookings fb
			WHERE fb.flight_seat_id = s.flight_seat_id
			  AND fb.status IN ('held','confirmed')
			  AND (fb.expires_at IS NULL OR fb.expires_at > now())
		)
		ORDER BY s.seat_number LIMIT 1`).Scan(&row).Error
	if err != nil || row.FlightSeatID == uuid.Nil {
		h.t.Fatalf("no free seat available: %v", err)
	}
	return row.FlightSeatID
}

func flightOrderBody(seatID uuid.UUID) map[string]any {
	return map[string]any{
		"currency": "USD",
		"items": []map[string]any{{
			"type":           "flight",
			"flight_seat_id": seatID.String(),
			"passenger": map[string]any{
				"full_name":     "Integration Passenger",
				"date_of_birth": "1990-05-04",
				"nationality":   "EG",
			},
		}},
	}
}

func sign(body []byte, secret string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}
