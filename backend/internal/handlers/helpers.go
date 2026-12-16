package handlers

import (
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"

	"github.com/travelista/backend/internal/validation"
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
	return validation.ParseUUID(raw)
}

func idempotencyKey(c *fiber.Ctx) string {
	return strings.TrimSpace(c.Get("Idempotency-Key"))
}
