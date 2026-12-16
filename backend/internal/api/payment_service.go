package api

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/travelista/backend/internal/models"
)

// openPayment creates (or returns) the single open payment of an order. The
// simulated provider does not leave the database, so no transaction is held
// open for a network round trip.
func (a *App) openPayment(tx *gorm.DB, orderID, userID uuid.UUID) (*paymentResponse, error) {
	var order models.Order
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("order_id = ? AND user_id = ?", orderID, userID).First(&order).Error; err != nil {
		return nil, &apiError{status: fiber.StatusNotFound, code: "order_not_found", message: "Order not found."}
	}
	if order.Status != models.OrderPending {
		return nil, &apiError{status: fiber.StatusConflict, code: "order_not_payable", message: "This order can no longer be paid."}
	}
	if time.Now().After(order.ExpiresAt) {
		return nil, &apiError{status: fiber.StatusConflict, code: "order_expired", message: "This order has expired. Start the booking again."}
	}

	var existing models.Payment
	err := tx.Where("order_id = ? AND status IN ?", orderID, []string{models.PaymentPending, models.PaymentRequiresAction}).
		Order("created_at DESC").First(&existing).Error
	if err == nil {
		checkout := &checkoutInfo{Token: deref(existing.ProviderPaymentID), ExpiresAt: order.ExpiresAt, Provider: existing.Provider}
		return ptr(toPaymentResponse(&existing, checkout)), nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	providerPaymentID := "mock_" + uuid.NewString()
	payment := models.Payment{
		ID:                uuid.New(),
		OrderID:           order.ID,
		UserID:            userID,
		Provider:          a.cfg.Payment.Provider,
		ProviderPaymentID: &providerPaymentID,
		Amount:            order.TotalAmount,
		Currency:          order.Currency,
		Status:            models.PaymentPending,
	}
	if err := tx.Create(&payment).Error; err != nil {
		return nil, err
	}
	if err := recordEvent(tx, payment.ID, nil, models.PaymentPending, "api"); err != nil {
		return nil, err
	}

	checkout := &checkoutInfo{Token: providerPaymentID, ExpiresAt: order.ExpiresAt, Provider: payment.Provider}
	return ptr(toPaymentResponse(&payment, checkout)), nil
}

// applyPaymentOutcome is shared by the client confirmation and the signed
// webhook. It is idempotent and ignores duplicate/out-of-order callbacks.
func (a *App) applyPaymentOutcome(tx *gorm.DB, paymentID, userID uuid.UUID, outcome, source string) (*models.Payment, error) {
	var payment models.Payment
	query := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("payment_id = ?", paymentID)
	if userID != uuid.Nil {
		query = query.Where("user_id = ?", userID)
	}
	if err := query.First(&payment).Error; err != nil {
		return nil, &apiError{status: fiber.StatusNotFound, code: "payment_not_found", message: "Payment not found."}
	}

	target := models.PaymentPaid
	if outcome == "failed" {
		target = models.PaymentFailed
	}
	if payment.Status == target {
		// Already applied (duplicate callback).
		return &payment, nil
	}
	if payment.Status == models.PaymentRefunded {
		return nil, &apiError{status: fiber.StatusConflict, code: "payment_refunded", message: "This payment was refunded."}
	}

	now := time.Now()
	updates := map[string]any{"status": target, "updated_at": now}
	if target == models.PaymentPaid {
		updates["paid_at"] = now

		var order models.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("order_id = ?", payment.OrderID).First(&order).Error; err != nil {
			return nil, err
		}
		if order.Status != models.OrderPending {
			return nil, &apiError{status: fiber.StatusConflict, code: "order_not_payable", message: "This order can no longer be paid."}
		}
		if time.Now().After(order.ExpiresAt) {
			return nil, &apiError{status: fiber.StatusConflict, code: "order_expired", message: "This order has expired."}
		}

		// Confirmed bookings are inventory for good: clear the checkout
		// deadline, otherwise availability queries would ignore them once the
		// original hold window passes and the seat/room could be sold twice.
		confirmed := map[string]any{"status": models.BookingConfirmed, "expires_at": nil}
		if err := tx.Model(&models.FlightBooking{}).Where("order_id = ? AND status = ?", order.ID, models.BookingHeld).
			Updates(confirmed).Error; err != nil {
			return nil, err
		}
		if err := tx.Model(&models.RoomBooking{}).Where("order_id = ? AND status = ?", order.ID, models.BookingHeld).
			Updates(confirmed).Error; err != nil {
			return nil, err
		}
		if err := tx.Model(&models.Order{}).Where("order_id = ?", order.ID).
			Updates(map[string]any{"status": models.OrderConfirmed, "updated_at": now}).Error; err != nil {
			return nil, err
		}
	}

	if err := tx.Model(&models.Payment{}).Where("payment_id = ?", payment.ID).Updates(updates).Error; err != nil {
		return nil, err
	}
	if err := recordEvent(tx, payment.ID, &payment.Status, target, source); err != nil {
		return nil, err
	}

	payment.Status = target
	if target == models.PaymentPaid {
		payment.PaidAt = &now
	}
	return &payment, nil
}

func recordEvent(tx *gorm.DB, paymentID uuid.UUID, oldStatus *string, newStatus, source string) error {
	return tx.Create(&models.PaymentEvent{
		ID:        uuid.New(),
		PaymentID: paymentID,
		OldStatus: oldStatus,
		NewStatus: newStatus,
		Source:    source,
	}).Error
}

func validSignature(body []byte, signature, secret string) bool {
	if signature == "" || secret == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	expected := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(strings.ToLower(signature)))
}
