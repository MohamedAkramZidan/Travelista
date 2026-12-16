package api

import (
	"encoding/json"
	"errors"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/idempotency"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
)

func (a *App) createPayment(c *fiber.Ctx) error {
	user := a.currentUser(c)
	orderID, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The order id is not a valid UUID.")
	}
	key := idempotencyKey(c)
	if key == "" {
		return response.BadRequest(c, "An Idempotency-Key header is required for this operation.")
	}

	outcome, err := idempotency.Run(c.Context(), a.txm, user.ID, key, "create_payment",
		idempotency.Hash(c.Body()), func(tx *gorm.DB) (*response.Body, error) {
			payment, err := a.openPayment(tx, orderID, user.ID)
			if err != nil {
				return nil, err
			}
			return &response.Body{
				IsSuccess:  true,
				StatusCode: fiber.StatusCreated,
				Data:       payment,
				Message:    "Payment initiated",
			}, nil
		})
	if err != nil {
		return a.idempotencyError(c, err)
	}
	return response.SendRaw(c, outcome.Status, outcome.Body)
}

func (a *App) getPayment(c *fiber.Ctx) error {
	user := a.currentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The payment id is not a valid UUID.")
	}
	var payment models.Payment
	if err := a.db.Where("payment_id = ? AND user_id = ?", id, user.ID).First(&payment).Error; err != nil {
		return response.NotFound(c, "Payment not found.")
	}
	return response.OK(c, toPaymentResponse(&payment, nil), "Payment loaded")
}

func (a *App) confirmPayment(c *fiber.Ctx) error {
	user := a.currentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The payment id is not a valid UUID.")
	}
	var req confirmPaymentRequest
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

	var updated models.Payment
	err := a.txm.Do(c.Context(), func(tx *gorm.DB) error {
		payment, err := a.applyPaymentOutcome(tx, id, user.ID, outcome, "client")
		if err != nil {
			return err
		}
		updated = *payment
		return nil
	})
	if err != nil {
		var ae *apiError
		if errors.As(err, &ae) {
			return response.Fail(c, ae.status, ae.code, ae.message)
		}
		return response.InternalServerError(c, "Could not confirm the payment.")
	}
	return response.OK(c, toPaymentResponse(&updated, nil), "Payment updated")
}

func (a *App) paymentWebhook(c *fiber.Ctx) error {
	body := c.Body()
	signature := c.Get("X-Signature")
	if !validSignature(body, signature, a.cfg.Payment.WebhookSecret) {
		return response.Unauthorized(c, "Invalid webhook signature.")
	}

	var payload webhookPayload
	if err := json.Unmarshal(body, &payload); err != nil {
		return response.BadRequest(c, "The webhook payload is not valid JSON.")
	}
	paymentID, err := uuid.Parse(payload.PaymentID)
	if err != nil {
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

	var duplicate bool
	err = a.txm.Do(c.Context(), func(tx *gorm.DB) error {
		var existing models.Payment
		if err := tx.Where("payment_id = ?", paymentID).First(&existing).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return &apiError{status: fiber.StatusNotFound, code: "payment_not_found", message: "Payment not found."}
			}
			return err
		}
		duplicate = existing.Status == status
		if duplicate {
			return nil
		}
		if existing.Status == models.PaymentRefunded {
			duplicate = true
			return nil
		}
		_, applyErr := a.applyPaymentOutcome(tx, paymentID, uuid.Nil, status, "webhook")
		return applyErr
	})
	if err != nil {
		var ae *apiError
		if errors.As(err, &ae) {
			return response.Fail(c, ae.status, ae.code, ae.message)
		}
		if database.IsRetryable(err) {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "Please retry the webhook.")
		}
		return response.InternalServerError(c, "Could not process the webhook.")
	}
	return response.OK(c, fiber.Map{"duplicate": duplicate}, "Webhook processed")
}

func (a *App) listPaymentEvents(c *fiber.Ctx) error {
	user := a.currentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The payment id is not a valid UUID.")
	}
	var payment models.Payment
	if err := a.db.Where("payment_id = ? AND user_id = ?", id, user.ID).First(&payment).Error; err != nil {
		return response.NotFound(c, "Payment not found.")
	}
	var events []models.PaymentEvent
	if err := a.db.Where("payment_id = ?", id).Order("created_at").Find(&events).Error; err != nil {
		return response.InternalServerError(c, "Could not load the payment events.")
	}
	return response.OK(c, events, "Payment events loaded")
}
