package database

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

// SQLSTATE codes.
const (
	codeSerializationFailure = "40001" // retry
	codeRetryStatement       = "40003" // retry
	codeUniqueViolation      = "23505"
	codeForeignKeyViolation  = "23503"
)

// Checks if the error can be retried.
func IsRetryable(err error) bool {
	code, ok := sqlState(err)
	return ok && (code == codeSerializationFailure || code == codeRetryStatement)
}

// Checks if the error is a duplicate key.
func IsUniqueViolation(err error) bool {
	code, ok := sqlState(err)
	return ok && code == codeUniqueViolation
}

// Checks if the error is a foreign key violation.
func IsForeignKeyViolation(err error) bool {
	code, ok := sqlState(err)
	return ok && code == codeForeignKeyViolation
}

// Extracts the SQL error code.
func sqlState(err error) (string, bool) {
	var pgErr *pgconn.PgError

	if errors.As(err, &pgErr) {
		return pgErr.Code, true
	}

	return "", false
}
