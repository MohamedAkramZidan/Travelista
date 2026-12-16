package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/travelista/backend/internal/models"
)

type PaymentResponse struct {
	PaymentID         uuid.UUID     `json:"payment_id"`
	OrderID           uuid.UUID     `json:"order_id"`
	Status            string        `json:"status"`
	Provider          string        `json:"provider"`
	ProviderPaymentID *string       `json:"provider_payment_id"`
	Amount            float64       `json:"amount"`
	Currency          string        `json:"currency"`
	PaidAt            *time.Time    `json:"paid_at"`
	CreatedAt         time.Time     `json:"created_at"`
	Checkout          *CheckoutInfo `json:"checkout,omitempty"`
}

type CheckoutInfo struct {
	Token     string    `json:"token"`
	ExpiresAt time.Time `json:"expires_at"`
	Provider  string    `json:"provider"`
}

func ToPaymentResponse(p *models.Payment, checkout *CheckoutInfo) PaymentResponse {
	return PaymentResponse{
		PaymentID:         p.ID,
		OrderID:           p.OrderID,
		Status:            p.Status,
		Provider:          p.Provider,
		ProviderPaymentID: p.ProviderPaymentID,
		Amount:            p.Amount,
		Currency:          p.Currency,
		PaidAt:            p.PaidAt,
		CreatedAt:         p.CreatedAt,
		Checkout:          checkout,
	}
}

type ConfirmPaymentRequest struct {
	Outcome string `json:"outcome"` // paid | failed
}

type WebhookPayload struct {
	PaymentID string `json:"payment_id"`
	Status    string `json:"status"`
	EventID   string `json:"event_id"`
}
