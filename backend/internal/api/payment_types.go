package api

import (
	"time"

	"github.com/google/uuid"

	"github.com/travelista/backend/internal/models"
)

type paymentResponse struct {
	PaymentID         uuid.UUID     `json:"payment_id"`
	OrderID           uuid.UUID     `json:"order_id"`
	Status            string        `json:"status"`
	Provider          string        `json:"provider"`
	ProviderPaymentID *string       `json:"provider_payment_id"`
	Amount            float64       `json:"amount"`
	Currency          string        `json:"currency"`
	PaidAt            *time.Time    `json:"paid_at"`
	CreatedAt         time.Time     `json:"created_at"`
	Checkout          *checkoutInfo `json:"checkout,omitempty"`
}

type checkoutInfo struct {
	Token     string    `json:"token"`
	ExpiresAt time.Time `json:"expires_at"`
	Provider  string    `json:"provider"`
}

func toPaymentResponse(p *models.Payment, checkout *checkoutInfo) paymentResponse {
	return paymentResponse{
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

type confirmPaymentRequest struct {
	Outcome string `json:"outcome"` // paid | failed
}

type webhookPayload struct {
	PaymentID string `json:"payment_id"`
	Status    string `json:"status"`
	EventID   string `json:"event_id"`
}
