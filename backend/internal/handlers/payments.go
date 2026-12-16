package handlers

import (
	"encoding/json"
	"strings"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/middleware"
	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/validation"
)

func (h *Handlers) CreatePayment(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	orderID, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The order id is not a valid UUID.")
	}
	key := idempotencyKey(c)
	if key == "" {
		return response.BadRequest(c, "An Idempotency-Key header is required for this operation.")
	}

	outcome, err := h.payment.CreatePayment(c.Context(), user.ID, key, c.Body(), orderID)
	if err != nil {
		return h.idempotencyError(c, err)
	}
	return response.SendRaw(c, outcome.Status, outcome.Body)
}

func (h *Handlers) GetPayment(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The payment id is not a valid UUID.")
	}
	payment, err := h.payment.GetPayment(c.Context(), user.ID, id)
	if err != nil {
		return response.NotFound(c, "Payment not found.")
	}
	return response.OK(c, payment, "Payment loaded")
}

func (h *Handlers) ConfirmPayment(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The payment id is not a valid UUID.")
	}
	var req dto.ConfirmPaymentRequest
	_ = c.BodyParser(&req)
	outcome := strings.ToLower(strings.TrimSpace(req.Outcome))
	if outcome == "" {
		outcome = "paid"
	}
	if outcome != "paid" && outcome != "failed" {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_outcome", Message: "outcome must be paid or failed.", Field: "outcome"},
		})
	}

	payment, err := h.payment.ConfirmPayment(c.Context(), user.ID, id, outcome)
	if err != nil {
		return writeError(c, err, "Could not confirm the payment.")
	}
	return response.OK(c, payment, "Payment updated")
}

func (h *Handlers) PaymentWebhook(c *fiber.Ctx) error {
	body := c.Body()
	signature := c.Get("X-Signature")
	if !h.payment.VerifyWebhookSignature(body, signature) {
		return response.Unauthorized(c, "Invalid webhook signature.")
	}

	var payload dto.WebhookPayload
	if err := json.Unmarshal(body, &payload); err != nil {
		return response.BadRequest(c, "The webhook payload is not valid JSON.")
	}
	paymentID, ok := validation.ParseUUID(payload.PaymentID)
	if !ok {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_payment_id", Message: "payment_id must be a UUID.", Field: "payment_id"},
		})
	}
	status := strings.ToLower(strings.TrimSpace(payload.Status))
	if status != "paid" && status != "failed" {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_status", Message: "status must be paid or failed.", Field: "status"},
		})
	}

	duplicate, err := h.payment.ProcessWebhook(c.Context(), paymentID, status)
	if err != nil {
		if handled, respErr := writeServiceError(c, err); handled {
			return respErr
		}
		if database.IsRetryable(err) {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "Please retry the webhook.")
		}
		return response.InternalServerError(c, "Could not process the webhook.")
	}
	return response.OK(c, fiber.Map{"duplicate": duplicate}, "Webhook processed")
}

func (h *Handlers) ListPaymentEvents(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The payment id is not a valid UUID.")
	}
	events, err := h.payment.ListPaymentEvents(c.Context(), user.ID, id)
	if err != nil {
		if handled, respErr := writeServiceError(c, err); handled {
			return respErr
		}
		return response.InternalServerError(c, "Could not load the payment events.")
	}
	return response.OK(c, events, "Payment events loaded")
}
