package auth_test

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/travelista/backend/internal/auth"
)

func TestSessionParsesKeycloakEpochMilliseconds(t *testing.T) {
	raw := []byte(`{
		"id": "session-1",
		"ipAddress": "203.0.113.5",
		"start": 1700000000000,
		"lastAccess": 1700000060000,
		"clients": ["travelista-client"]
	}`)

	var session auth.Session
	if err := json.Unmarshal(raw, &session); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if session.LastAccess.UnixMilli() != 1700000060000 {
		t.Fatalf("lastAccess = %v", session.LastAccess)
	}
	if want := time.UnixMilli(1700000000000); !session.Start.Equal(want) {
		t.Fatalf("start = %v, want %v", session.Start, want)
	}
	if session.IPAddress != "203.0.113.5" || len(session.Clients) != 1 {
		t.Fatalf("unexpected session: %+v", session)
	}
}

func TestSessionAcceptsRFC3339AndMissingTimes(t *testing.T) {
	var session auth.Session
	if err := json.Unmarshal([]byte(`{"id":"x","start":"2024-01-02T03:04:05Z"}`), &session); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if session.Start.Year() != 2024 {
		t.Fatalf("start = %v", session.Start)
	}
	if !session.LastAccess.IsZero() {
		t.Fatalf("missing lastAccess should stay zero, got %v", session.LastAccess)
	}
}
