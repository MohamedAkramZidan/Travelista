package database_test

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/config"
	"github.com/travelista/backend/internal/database"
)

func testConfig() config.Database {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		url = "postgresql://root@localhost:26257,localhost:26258,localhost:26259/travelista?sslmode=disable"
	}
	return config.Database{
		URL:            url,
		ConnectTimeout: 5 * time.Second,
		MaxConns:       5,
		MinConns:       1,
		MaxRetries:     3,
		BaseDelay:      time.Millisecond,
		MaxDelay:       5 * time.Millisecond,
	}
}

func openTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := database.Open(context.Background(), testConfig())
	if err != nil {
		if os.Getenv("TEST_DATABASE_URL") != "" {
			t.Fatalf("CockroachDB is required but unreachable: %v", err)
		}
		t.Skipf("CockroachDB is not available: %v", err)
	}
	return db
}

func TestTxManagerRetriesOnlySerializationFailures(t *testing.T) {
	db := openTestDB(t)
	txm := database.NewTxManager(db, testConfig())

	attempts := 0
	err := txm.Do(context.Background(), func(tx *gorm.DB) error {
		attempts++
		if attempts < 3 {
			return &pgconn.PgError{Code: "40001", Message: "restart transaction"}
		}
		return tx.Exec("SELECT 1").Error
	})
	if err != nil {
		t.Fatalf("expected the retry to succeed, got %v", err)
	}
	if attempts != 3 {
		t.Fatalf("expected 3 attempts, got %d", attempts)
	}

	attempts = 0
	err = txm.Do(context.Background(), func(tx *gorm.DB) error {
		attempts++
		return &pgconn.PgError{Code: "23505", Message: "duplicate key"}
	})
	if err == nil {
		t.Fatal("expected the non-retryable error to be returned")
	}
	if attempts != 1 {
		t.Fatalf("a non-retryable error must not be retried, got %d attempts", attempts)
	}

	attempts = 0
	err = txm.Do(context.Background(), func(tx *gorm.DB) error {
		attempts++
		return &pgconn.PgError{Code: "40001", Message: "restart transaction"}
	})
	if err == nil {
		t.Fatal("expected retries to be exhausted")
	}
	if attempts != 4 {
		t.Fatalf("expected 4 attempts (1 + 3 retries), got %d", attempts)
	}
}

func TestTxManagerHonoursContextCancellation(t *testing.T) {
	db := openTestDB(t)
	txm := database.NewTxManager(db, testConfig())

	ctx, cancel := context.WithCancel(context.Background())
	attempts := 0
	err := txm.Do(ctx, func(tx *gorm.DB) error {
		attempts++
		cancel()
		return &pgconn.PgError{Code: "40001"}
	})
	if err == nil {
		t.Fatal("expected an error")
	}
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled, got %v", err)
	}
	if attempts != 1 {
		t.Fatalf("expected no retry after cancellation, got %d attempts", attempts)
	}
}

func TestOpenFailsWhenTheClusterIsUnreachable(t *testing.T) {
	cfg := testConfig()
	cfg.URL = "postgresql://root@127.0.0.1:59999/travelista?sslmode=disable"
	cfg.ConnectTimeout = 2 * time.Second
	if _, err := database.Open(context.Background(), cfg); err == nil {
		t.Fatal("expected Open to fail for an unreachable cluster")
	}
}

// TestTxManagerRetriesARealSerializationFailure produces a genuine 40001 from
// CockroachDB: the retried transaction reads a row, a competing transaction
// updates and commits it, and the first transaction then writes based on the
// stale read. The manager must restart it and the second attempt must succeed.
func TestTxManagerRetriesARealSerializationFailure(t *testing.T) {
	db := openTestDB(t)
	txm := database.NewTxManager(db, testConfig())

	if err := db.Exec("CREATE TABLE IF NOT EXISTS retry_probe (id INT PRIMARY KEY, value INT NOT NULL)").Error; err != nil {
		t.Fatalf("create probe: %v", err)
	}
	t.Cleanup(func() { _ = db.Exec("DROP TABLE IF EXISTS retry_probe").Error })
	if err := db.Exec("INSERT INTO retry_probe (id, value) VALUES (1, 0) ON CONFLICT (id) DO UPDATE SET value = 0").Error; err != nil {
		t.Fatalf("seed probe: %v", err)
	}

	read := make(chan struct{})
	competed := make(chan struct{})
	var once sync.Once
	go func() {
		<-read
		_ = db.Transaction(func(tx *gorm.DB) error {
			return tx.Exec("UPDATE retry_probe SET value = value + 10 WHERE id = 1").Error
		})
		close(competed)
	}()

	attempts := 0
	err := txm.Do(context.Background(), func(tx *gorm.DB) error {
		attempts++
		var value int
		if err := tx.Raw("SELECT value FROM retry_probe WHERE id = 1").Scan(&value).Error; err != nil {
			return err
		}
		once.Do(func() {
			close(read)
			<-competed
		})
		return tx.Exec("UPDATE retry_probe SET value = ? WHERE id = 1", value+1).Error
	})
	if err != nil {
		t.Fatalf("expected the serialization failure to be retried, got %v", err)
	}
	if attempts != 2 {
		t.Fatalf("expected 2 attempts, got %d", attempts)
	}
}
