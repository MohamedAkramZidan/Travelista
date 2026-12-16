package api

import (
	"errors"
	"log"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/idempotency"
	"github.com/travelista/backend/internal/response"
)

type apiError struct {
	status  int
	code    string
	message string
}

func (e *apiError) Error() string { return e.message }

func (a *App) idempotencyError(c *fiber.Ctx, err error) error {
	// Log the cause server-side; the client only sees a safe message.
	log.Printf("idempotent operation failed: %v", err)
	switch {
	case errors.Is(err, idempotency.ErrKeyReuse):
		return response.Conflict(c, "idempotency_key_reuse", "This Idempotency-Key was already used with a different request.")
	case errors.Is(err, idempotency.ErrInProgress):
		return response.Conflict(c, "request_in_progress", "A request with this Idempotency-Key is already being processed.")
	}
	var ae *apiError
	if errors.As(err, &ae) {
		return response.Fail(c, ae.status, ae.code, ae.message)
	}
	if database.IsUniqueViolation(err) {
		return response.Conflict(c, "duplicate", "That resource was already taken.")
	}
	return response.InternalServerError(c, "The operation could not be completed.")
}
