package services

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/config"
	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/idempotency"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/repositories"
	"github.com/travelista/backend/internal/response"
)

type PaymentService struct {
	repo          *repositories.Repository
	txm           *database.TxManager
	provider      string
	webhookSecret string
}

func NewPaymentService(repo *repositories.Repository, txm *database.TxManager, cfg config.Payment) *PaymentService {
	return &PaymentService{
		repo:          repo,
		txm:           txm,
		provider:      cfg.Provider,
		webhookSecret: cfg.WebhookSecret,
	}
}

func (s *PaymentService) CreatePayment(
	ctx context.Context,
	userID uuid.UUID,
	key string,
	rawBody []byte,
	orderID uuid.UUID,
) (*idempotency.Outcome, error) {
	return idempotency.Run(ctx, s.txm, userID, key, "create_payment", idempotency.Hash(rawBody),
		func(tx *gorm.DB) (*response.Body, error) {
			payment, err := s.openPayment(ctx, s.repo.WithTx(tx), orderID, userID)
			if err != nil {
				return nil, err
			}
			return &response.Body{
				IsSuccess:  true,
				StatusCode: http.StatusCreated,
				Data:       payment,
				Message:    "Payment initiated",
			}, nil
		})
}

func (s *PaymentService) openPayment(
	ctx context.Context,
	repo *repositories.Repository,
	orderID, userID uuid.UUID,
) (*dto.PaymentResponse, error) {
	order, err := repo.LockOrderForUser(ctx, orderID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, notFoundError("order_not_found", "Order not found.")
		}
		return nil, err
	}
	if order.Status != models.OrderPending {
		return nil, conflictError("order_not_payable", "This order can no longer be paid.")
	}
	if time.Now().After(order.ExpiresAt) {
		return nil, conflictError("order_expired", "This order has expired. Start the booking again.")
	}

	existing, err := repo.FindOpenPaymentForOrder(ctx, orderID)
	if err == nil {
		checkout := &dto.CheckoutInfo{
			Token:     deref(existing.ProviderPaymentID),
			ExpiresAt: order.ExpiresAt,
			Provider:  existing.Provider,
		}
		resp := dto.ToPaymentResponse(existing, checkout)
		return &resp, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	providerPaymentID := "mock_" + uuid.NewString()
	payment := models.Payment{
		ID:                uuid.New(),
		OrderID:           order.ID,
		UserID:            userID,
		Provider:          s.provider,
		ProviderPaymentID: &providerPaymentID,
		Amount:            order.TotalAmount,
		Currency:          order.Currency,
		Status:            models.PaymentPending,
	}
	if err := repo.CreatePayment(ctx, &payment); err != nil {
		return nil, err
	}
	if err := recordEvent(ctx, repo, payment.ID, nil, models.PaymentPending, "api"); err != nil {
		return nil, err
	}

	checkout := &dto.CheckoutInfo{
		Token:     providerPaymentID,
		ExpiresAt: order.ExpiresAt,
		Provider:  payment.Provider,
	}
	resp := dto.ToPaymentResponse(&payment, checkout)
	return &resp, nil
}

func (s *PaymentService) GetPayment(ctx context.Context, userID, paymentID uuid.UUID) (*dto.PaymentResponse, error) {
	payment, err := s.repo.FindPaymentForUser(ctx, paymentID, userID)
	if err != nil {
		return nil, notFoundError("not_found", "Payment not found.")
	}
	resp := dto.ToPaymentResponse(payment, nil)
	return &resp, nil
}

func (s *PaymentService) ConfirmPayment(ctx context.Context, userID, paymentID uuid.UUID, outcome string) (*dto.PaymentResponse, error) {
	var updated *models.Payment
	err := s.txm.Do(ctx, func(tx *gorm.DB) error {
		payment, err := s.applyPaymentOutcome(ctx, s.repo.WithTx(tx), paymentID, userID, outcome, "client")
		if err != nil {
			return err
		}
		updated = payment
		return nil
	})
	if err != nil {
		return nil, err
	}
	resp := dto.ToPaymentResponse(updated, nil)
	return &resp, nil
}

// applyPaymentOutcome is shared by the client confirmation and the signed
// webhook. It is idempotent and ignores duplicate/out-of-order callbacks.
func (s *PaymentService) applyPaymentOutcome(
	ctx context.Context,
	repo *repositories.Repository,
	paymentID, userID uuid.UUID,
	outcome, source string,
) (*models.Payment, error) {
	var payment *models.Payment
	var err error
	if userID != uuid.Nil {
		payment, err = repo.LockPaymentForUser(ctx, paymentID, userID)
	} else {
		payment, err = repo.LockPayment(ctx, paymentID)
	}
	if err != nil {
		return nil, notFoundError("payment_not_found", "Payment not found.")
	}

	target := models.PaymentPaid
	if outcome == "failed" {
		target = models.PaymentFailed
	}
	if payment.Status == target {
		// Already applied (duplicate callback).
		return payment, nil
	}
	if payment.Status == models.PaymentRefunded {
		return nil, conflictError("payment_refunded", "This payment was refunded.")
	}

	now := time.Now()
	updates := map[string]any{"status": target, "updated_at": now}
	if target == models.PaymentPaid {
		updates["paid_at"] = now

		order, err := repo.LockOrder(ctx, payment.OrderID)
		if err != nil {
			return nil, err
		}
		if order.Status != models.OrderPending {
			return nil, conflictError("order_not_payable", "This order can no longer be paid.")
		}
		if time.Now().After(order.ExpiresAt) {
			return nil, conflictError("order_expired", "This order has expired.")
		}

		// Confirmed bookings are inventory for good: clear the checkout
		// deadline, otherwise availability queries would ignore them once the
		// original hold window passes and the seat/room could be sold twice.
		if err := repo.UpdateHeldBookingsByOrder(ctx, order.ID, map[string]any{
			"status":     models.BookingConfirmed,
			"expires_at": nil,
		}); err != nil {
			return nil, err
		}
		if err := repo.UpdateOrder(ctx, order.ID, map[string]any{
			"status":     models.OrderConfirmed,
			"updated_at": now,
		}); err != nil {
			return nil, err
		}
	}

	if err := repo.UpdatePayment(ctx, payment.ID, updates); err != nil {
		return nil, err
	}
	if err := recordEvent(ctx, repo, payment.ID, &payment.Status, target, source); err != nil {
		return nil, err
	}

	payment.Status = target
	if target == models.PaymentPaid {
		payment.PaidAt = &now
	}
	return payment, nil
}

func (s *PaymentService) VerifyWebhookSignature(body []byte, signature string) bool {
	if signature == "" || s.webhookSecret == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(s.webhookSecret))
	mac.Write(body)
	expected := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(strings.ToLower(signature)))
}

func (s *PaymentService) ProcessWebhook(ctx context.Context, paymentID uuid.UUID, status string) (bool, error) {
	var duplicate bool
	err := s.txm.Do(ctx, func(tx *gorm.DB) error {
		repo := s.repo.WithTx(tx)
		existing, err := repo.FindPaymentByID(ctx, paymentID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return notFoundError("payment_not_found", "Payment not found.")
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
		_, applyErr := s.applyPaymentOutcome(ctx, repo, paymentID, uuid.Nil, status, "webhook")
		return applyErr
	})
	return duplicate, err
}

func (s *PaymentService) ListPaymentEvents(ctx context.Context, userID, paymentID uuid.UUID) ([]models.PaymentEvent, error) {
	if _, err := s.repo.FindPaymentForUser(ctx, paymentID, userID); err != nil {
		return nil, notFoundError("not_found", "Payment not found.")
	}
	events, err := s.repo.ListPaymentEvents(ctx, paymentID)
	if err != nil {
		return nil, internalError("Could not load the payment events.")
	}
	return events, nil
}
