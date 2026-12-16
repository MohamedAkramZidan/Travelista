// Package response renders every API reply with the same envelope:
//
//	{
//	  "isSuccess": true,
//	  "statusCode": 200,
//	  "data": {...},
//	  "message": "...",
//	  "meta": {"page":1,"limit":10,"total":100,"totalPages":10} | null
//	}
//
// Endpoints never return an empty body or 204: helpers always write JSON.
package response

import (
	"encoding/json"
	"net/http"

	"github.com/gofiber/fiber/v2"
)

// Meta is the pagination block. It is nil for non-paginated endpoints.
type Meta struct {
	Page       int `json:"page"`
	Limit      int `json:"limit"`
	Total      int `json:"total"`
	TotalPages int `json:"totalPages"`
}

// Body is the single response shape used by every handler.
type Body struct {
	IsSuccess  bool   `json:"isSuccess"`
	StatusCode int    `json:"statusCode"`
	Data       any    `json:"data"`
	Message    string `json:"message"`
	Meta       *Meta  `json:"meta"`
}

// APIError describes a failure and matches the frontend's ApiError type.
type APIError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Field   string `json:"field,omitempty"`
}

// ErrorData is the data payload used for failed requests.
type ErrorData struct {
	Error  APIError   `json:"error"`
	Errors []APIError `json:"errors,omitempty"`
}

// NewMeta builds pagination metadata and always yields at least one page.
func NewMeta(page, limit, total int) *Meta {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 1
	}
	totalPages := 0
	if total > 0 {
		totalPages = (total + limit - 1) / limit
	}
	return &Meta{Page: page, Limit: limit, Total: total, TotalPages: totalPages}
}

// Send writes the envelope.
func Send(c *fiber.Ctx, status int, success bool, data any, message string, meta *Meta) error {
	return c.Status(status).JSON(Body{
		IsSuccess:  success,
		StatusCode: status,
		Data:       data,
		Message:    message,
		Meta:       meta,
	})
}

// SendRaw writes a previously rendered envelope (used for idempotent replays).
func SendRaw(c *fiber.Ctx, status int, raw json.RawMessage) error {
	c.Status(status).Set(fiber.HeaderContentType, fiber.MIMEApplicationJSON)
	return c.Send(raw)
}

func OK(c *fiber.Ctx, data any, message string) error {
	return Send(c, http.StatusOK, true, data, message, nil)
}

func OKPage(c *fiber.Ctx, data any, meta *Meta, message string) error {
	return Send(c, http.StatusOK, true, data, message, meta)
}

func Created(c *fiber.Ctx, data any, message string) error {
	return Send(c, http.StatusCreated, true, data, message, nil)
}

func Accepted(c *fiber.Ctx, data any, message string) error {
	return Send(c, http.StatusAccepted, true, data, message, nil)
}

func BadRequest(c *fiber.Ctx, message string) error {
	return Fail(c, http.StatusBadRequest, "bad_request", message)
}

func Unauthorized(c *fiber.Ctx, message string) error {
	return Fail(c, http.StatusUnauthorized, "unauthorized", message)
}

func Forbidden(c *fiber.Ctx, message string) error {
	return Fail(c, http.StatusForbidden, "forbidden", message)
}

func NotFound(c *fiber.Ctx, message string) error {
	return Fail(c, http.StatusNotFound, "not_found", message)
}

func Conflict(c *fiber.Ctx, code, message string) error {
	return Fail(c, http.StatusConflict, code, message)
}

func InternalServerError(c *fiber.Ctx, message string) error {
	return Fail(c, http.StatusInternalServerError, "internal_error", message)
}

func TooManyRequests(c *fiber.Ctx, message string) error {
	return Fail(c, http.StatusTooManyRequests, "rate_limited", message)
}

// ValidationError reports one or more field errors.
func ValidationError(c *fiber.Ctx, errs []APIError) error {
	return Send(c, http.StatusUnprocessableEntity, false, ErrorData{
		Error:  APIError{Code: "validation_failed", Message: "The request contains invalid fields."},
		Errors: errs,
	}, "Validation failed", nil)
}

// Fail renders a single error.
func Fail(c *fiber.Ctx, status int, code, message string) error {
	return Send(c, status, false, ErrorData{Error: APIError{Code: code, Message: message}}, message, nil)
}

// StatusCode renders any status with an explicit message.
func StatusCode(c *fiber.Ctx, status int, data any, message string) error {
	return Send(c, status, status >= 200 && status < 300, data, message, nil)
}
