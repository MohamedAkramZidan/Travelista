package models

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

type Payment struct {
	ID                uuid.UUID  `gorm:"column:payment_id;primaryKey"`
	OrderID           uuid.UUID  `gorm:"column:order_id"`
	UserID            uuid.UUID  `gorm:"column:user_id"`
	Provider          string     `gorm:"column:provider"`
	ProviderPaymentID *string    `gorm:"column:provider_payment_id"`
	Amount            float64    `gorm:"column:amount"`
	Currency          string     `gorm:"column:currency"`
	Status            string     `gorm:"column:status"`
	PaidAt            *time.Time `gorm:"column:paid_at"`
	CreatedAt         time.Time  `gorm:"column:created_at"`
	UpdatedAt         time.Time  `gorm:"column:updated_at"`
}

func (Payment) TableName() string { return "payments" }

type PaymentEvent struct {
	ID        uuid.UUID       `gorm:"column:payment_event_id;primaryKey"`
	PaymentID uuid.UUID       `gorm:"column:payment_id"`
	OldStatus *string         `gorm:"column:old_status"`
	NewStatus string          `gorm:"column:new_status"`
	Source    string          `gorm:"column:source"`
	Metadata  json.RawMessage `gorm:"column:metadata;type:jsonb"`
	CreatedAt time.Time       `gorm:"column:created_at"`
}

func (PaymentEvent) TableName() string { return "payment_events" }

type IdempotencyKey struct {
	UserID         uuid.UUID       `gorm:"column:user_id;primaryKey"`
	Key            string          `gorm:"column:idempotency_key;primaryKey"`
	RequestHash    string          `gorm:"column:request_hash"`
	Operation      string          `gorm:"column:operation"`
	Status         string          `gorm:"column:status"`
	OrderID        *uuid.UUID      `gorm:"column:order_id"`
	PaymentID      *uuid.UUID      `gorm:"column:payment_id"`
	ResponseStatus *int            `gorm:"column:response_status"`
	ResponseBody   json.RawMessage `gorm:"column:response_body;type:jsonb"`
	CreatedAt      time.Time       `gorm:"column:created_at"`
	ExpiresAt      time.Time       `gorm:"column:expires_at"`
}

func (IdempotencyKey) TableName() string { return "idempotency_keys" }
