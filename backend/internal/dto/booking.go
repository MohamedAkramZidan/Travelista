package dto

import (
	"time"

	"github.com/google/uuid"
)

type BookingResponse struct {
	ID        uuid.UUID      `json:"id"`
	Category  string         `json:"category"`
	Status    string         `json:"status"`
	Tab       string         `json:"tab"`
	Reference string         `json:"reference"`
	BookedOn  time.Time      `json:"booked_on"`
	TotalPaid float64        `json:"total_paid"`
	Currency  string         `json:"currency"`
	Title     string         `json:"title"`
	Subtitle  string         `json:"subtitle"`
	Start     *time.Time     `json:"start,omitempty"`
	End       *time.Time     `json:"end,omitempty"`
	Details   map[string]any `json:"details,omitempty"`
}

type BookingSummary struct {
	ID        uuid.UUID `json:"id"`
	Category  string    `json:"category"`
	Status    string    `json:"status"`
	Reference string    `json:"reference"`
	BookedOn  time.Time `json:"booked_on"`
	TotalPaid float64   `json:"total_paid"`
	Currency  string    `json:"currency"`
}
