package handlers

import (
	"errors"
	"log"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/idempotency"
	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/services"
)

func writeServiceError(c *fiber.Ctx, err error) (bool, error) {
	var appErr *services.Error
	if errors.As(err, &appErr) {
		return true, response.Fail(c, appErr.Status, appErr.Code, appErr.Message)
	}
	return false, nil
}

func writeError(c *fiber.Ctx, err error, fallback string) error {
	if handled, respErr := writeServiceError(c, err); handled {
		return respErr
	}
	return response.InternalServerError(c, fallback)
}

func (h *Handlers) idempotencyError(c *fiber.Ctx, err error) error {
	// Log the cause server-side; the client only sees a safe message.
	log.Printf("idempotent operation failed: %v", err)
	switch {
	case errors.Is(err, idempotency.ErrKeyReuse):
		return response.Conflict(c, "idempotency_key_reuse", "This Idempotency-Key was already used with a different request.")
	case errors.Is(err, idempotency.ErrInProgress):
		return response.Conflict(c, "request_in_progress", "A request with this Idempotency-Key is already being processed.")
	}
	if handled, respErr := writeServiceError(c, err); handled {
		return respErr
	}
	if database.IsUniqueViolation(err) {
		return response.Conflict(c, "duplicate", "That resource was already taken.")
	}
	return response.InternalServerError(c, "The operation could not be completed.")
}
