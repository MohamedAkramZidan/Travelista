package api

import (
	"time"

	"github.com/google/uuid"
)

type bookingResponse struct {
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

type flightBookingRow struct {
	ID            uuid.UUID
	Status        string
	CreatedAt     time.Time
	PricePaid     float64
	Currency      string
	Airline       string
	FlightNumber  string
	Origin        string
	Destination   string
	DepartureTime time.Time
	ArrivalTime   time.Time
	SeatNumber    string
	Passenger     string
}

type stayBookingRow struct {
	ID         uuid.UUID
	Status     string
	CreatedAt  time.Time
	TotalPrice float64
	Currency   string
	HotelName  string
	RoomName   string
	StartDate  time.Time
	EndDate    time.Time
	Guests     int
	Rooms      int
}
