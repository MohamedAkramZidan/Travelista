// Package models holds the GORM mappings for the CockroachDB schema in
// database/migrations. They describe the tables; the schema itself is applied by
// the SQL migrations, never by AutoMigrate.
package models

// Domain statuses (CockroachDB enums are mapped to strings).
const (
	OrderPending   = "pending"
	OrderConfirmed = "confirmed"
	OrderCancelled = "cancelled"
	OrderExpired   = "expired"

	PaymentPending        = "pending"
	PaymentRequiresAction = "requires_action"
	PaymentPaid           = "paid"
	PaymentFailed         = "failed"
	PaymentRefunded       = "refunded"

	BookingHeld      = "held"
	BookingConfirmed = "confirmed"
	BookingCancelled = "cancelled"
	BookingExpired   = "expired"

	IdemProcessing = "processing"
	IdemCompleted  = "completed"
	IdemFailed     = "failed"
)
