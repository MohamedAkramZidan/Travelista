package database_test

import (
	"errors"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/travelista/backend/internal/database"
)

func pgErr(code string) error {
	return &pgconn.PgError{Code: code, Message: "test"}
}

func TestIsRetryable(t *testing.T) {
	if !database.IsRetryable(pgErr("40001")) {
		t.Fatal("40001 must be retryable")
	}
	if !database.IsRetryable(pgErr("40003")) {
		t.Fatal("40003 must be retryable")
	}
	for _, code := range []string{"23505", "23503", "22007", "42P01"} {
		if database.IsRetryable(pgErr(code)) {
			t.Fatalf("%s must not be retryable", code)
		}
	}
	if database.IsRetryable(errors.New("connection refused")) {
		t.Fatal("plain errors must not be retryable")
	}
	if database.IsRetryable(nil) {
		t.Fatal("nil must not be retryable")
	}
}

func TestViolationClassification(t *testing.T) {
	if !database.IsUniqueViolation(pgErr("23505")) {
		t.Fatal("23505 must be a unique violation")
	}
	if database.IsUniqueViolation(pgErr("40001")) {
		t.Fatal("40001 is not a unique violation")
	}
	if !database.IsForeignKeyViolation(pgErr("23503")) {
		t.Fatal("23503 must be a foreign key violation")
	}
}
