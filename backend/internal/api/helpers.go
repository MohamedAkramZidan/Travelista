package api

import (
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

func pagination(c *fiber.Ctx) (page, limit, offset int) {
	page, _ = strconv.Atoi(c.Query("page", "1"))
	limit, _ = strconv.Atoi(c.Query("limit", "10"))
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 10
	}
	if limit > 100 {
		limit = 100
	}
	return page, limit, (page - 1) * limit
}

func parseID(raw string) (uuid.UUID, bool) {
	id, err := uuid.Parse(raw)
	return id, err == nil
}

func parseDate(raw string) (time.Time, error) {
	return time.Parse("2006-01-02", raw)
}

func idempotencyKey(c *fiber.Ctx) string {
	return strings.TrimSpace(c.Get("Idempotency-Key"))
}

func ptr[T any](v T) *T { return &v }

func optional(value string) *string {
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		return nil
	}
	return &trimmed
}

func deref(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

// activeBookings returns the SQL fragment that marks inventory still owned by
// a booking. Confirmed rows own it permanently (even a row written before the
// expires_at cleanup); held rows release it when the checkout window passes.
func activeBookings(alias string) string {
	return "(" + alias + ".status = 'confirmed' OR (" + alias + ".status = 'held' AND (" +
		alias + ".expires_at IS NULL OR " + alias + ".expires_at > now())))"
}

// splitSeat turns "12C" into row 12, column "C".
func splitSeat(number string) (int, string) {
	digits := 0
	for digits < len(number) && number[digits] >= '0' && number[digits] <= '9' {
		digits++
	}
	row, _ := strconv.Atoi(number[:digits])
	return row, number[digits:]
}

func validEmail(email string) bool {
	at := strings.IndexByte(email, '@')
	return at > 0 && at < len(email)-3 && strings.Contains(email[at+1:], ".")
}
