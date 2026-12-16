// Package validation contains the small, shared input checks used by the HTTP
// handlers and application services.
package validation

import (
	"strings"
	"time"

	"github.com/google/uuid"
)

const (
	DateLayout        = "2006-01-02"
	MinPasswordLength = 8
)

// Email performs the same lightweight structural check used by the APIs.
func Email(email string) bool {
	at := strings.IndexByte(email, '@')
	return at > 0 && at < len(email)-3 && strings.Contains(email[at+1:], ".")
}

// Password reports whether the password meets the minimum length.
func Password(password string) bool {
	return len(password) >= MinPasswordLength
}

// DocumentType reports whether the value is one of the supported travel
// document types.
func DocumentType(value string) bool {
	return value == "Passport" || value == "National ID"
}

// ParseDate parses an API date in YYYY-MM-DD format.
func ParseDate(raw string) (time.Time, error) {
	return time.Parse(DateLayout, raw)
}

// ParseUUID parses a path/body identifier.
func ParseUUID(raw string) (uuid.UUID, bool) {
	id, err := uuid.Parse(raw)
	return id, err == nil
}
