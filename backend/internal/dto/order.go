package dto

import (
	"time"

	"github.com/google/uuid"
)

type PassengerRequest struct {
	FullName       string `json:"full_name"`
	DateOfBirth    string `json:"date_of_birth"`
	Nationality    string `json:"nationality"`
	DocumentType   string `json:"document_type"`
	DocumentNumber string `json:"document_number"`
}

type OrderItemRequest struct {
	Type         string            `json:"type"`
	FlightSeatID string            `json:"flight_seat_id"`
	Passenger    *PassengerRequest `json:"passenger"`

	RoomID   string `json:"room_id"`
	CheckIn  string `json:"check_in"`
	CheckOut string `json:"check_out"`
	Guests   int    `json:"guests"`
	Rooms    int    `json:"rooms"`
}

type CreateOrderRequest struct {
	Currency string             `json:"currency"`
	Items    []OrderItemRequest `json:"items"`
}

type FlightItem struct {
	Type            string    `json:"type"`
	FlightBookingID uuid.UUID `json:"flight_booking_id"`
	Status          string    `json:"status"`
	SeatNumber      string    `json:"seat_number"`
	CabinClass      string    `json:"cabin_class"`
	Airline         string    `json:"airline"`
	FlightNumber    string    `json:"flight_number"`
	Origin          string    `json:"origin"`
	Destination     string    `json:"destination"`
	DepartureTime   time.Time `json:"departure_time"`
	ArrivalTime     time.Time `json:"arrival_time"`
	PassengerName   string    `json:"passenger_name"`
	Price           float64   `json:"price"`
	Currency        string    `json:"currency"`
}

type HotelItem struct {
	Type          string    `json:"type"`
	RoomBookingID uuid.UUID `json:"room_booking_id"`
	Status        string    `json:"status"`
	HotelName     string    `json:"hotel_name"`
	RoomName      string    `json:"room_name"`
	CheckIn       string    `json:"check_in"`
	CheckOut      string    `json:"check_out"`
	Nights        int       `json:"nights"`
	Guests        int       `json:"guests"`
	Rooms         int       `json:"rooms"`
	TotalPrice    float64   `json:"total_price"`
	Currency      string    `json:"currency"`
}

type OrderResponse struct {
	OrderID     uuid.UUID `json:"order_id"`
	Status      string    `json:"status"`
	Currency    string    `json:"currency"`
	TotalAmount float64   `json:"total_amount"`
	ExpiresAt   time.Time `json:"expires_at"`
	CreatedAt   time.Time `json:"created_at"`
	Items       []any     `json:"items"`
}
