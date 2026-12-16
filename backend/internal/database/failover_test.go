package database_test

import (
	"context"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/travelista/backend/internal/database"
)

// TestOpenFailsOverToReachableHost verifies that a DSN host list fails over to
// the next host when the first host is unreachable.
func TestOpenFailsOverToReachableHost(t *testing.T) {
	base := testConfig()
	parsed, err := url.Parse(base.URL)
	if err != nil {
		t.Fatalf("parse test database URL: %v", err)
	}
	hosts := strings.Split(parsed.Host, ",")
	if len(hosts) == 0 || hosts[0] == "" {
		t.Fatalf("test database URL has no hosts")
	}

	// Keep the real host list, but put an unreachable TCP endpoint first.
	parsed.Host = "127.0.0.1:59999," + strings.Join(hosts, ",")
	cfg := base
	cfg.URL = parsed.String()
	cfg.ConnectTimeout = 5 * time.Second

	db, err := database.Open(context.Background(), cfg)
	if err != nil {
		t.Fatalf("expected failover to a reachable host, got %v", err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatalf("get database handle: %v", err)
	}
	t.Cleanup(func() { _ = sqlDB.Close() })
	if err := sqlDB.PingContext(context.Background()); err != nil {
		t.Fatalf("ping after failover: %v", err)
	}
}
