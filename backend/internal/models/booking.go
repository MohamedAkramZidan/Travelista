package models

import (
	"time"

	"github.com/google/uuid"
)

type Order struct {
	ID          uuid.UUID `gorm:"column:order_id;primaryKey"`
	UserID      uuid.UUID `gorm:"column:user_id"`
	Status      string    `gorm:"column:status"`
	TotalAmount float64   `gorm:"column:total_amount"`
	Currency    string    `gorm:"column:currency"`
	ExpiresAt   time.Time `gorm:"column:expires_at"`
	CreatedAt   time.Time `gorm:"column:created_at"`
	UpdatedAt   time.Time `gorm:"column:updated_at"`
}

func (Order) TableName() string { return "orders" }

type Passenger struct {
	ID             uuid.UUID `gorm:"column:passenger_id;primaryKey"`
	UserID         uuid.UUID `gorm:"column:user_id"`
	FullName       string    `gorm:"column:full_name"`
	DateOfBirth    time.Time `gorm:"column:date_of_birth;type:date"`
	Nationality    *string   `gorm:"column:nationality"`
	DocumentType   *string   `gorm:"column:document_type"`
	DocumentNumber *string   `gorm:"column:document_number"`
	CreatedAt      time.Time `gorm:"column:created_at"`
}

func (Passenger) TableName() string { return "passengers" }

type FlightBooking struct {
	ID           uuid.UUID  `gorm:"column:flight_booking_id;primaryKey"`
	OrderID      uuid.UUID  `gorm:"column:order_id"`
	FlightSeatID uuid.UUID  `gorm:"column:flight_seat_id"`
	PassengerID  uuid.UUID  `gorm:"column:passenger_id"`
	Status       string     `gorm:"column:status"`
	PricePaid    float64    `gorm:"column:price_paid"`
	Currency     string     `gorm:"column:currency"`
	ExpiresAt    *time.Time `gorm:"column:expires_at"`
	CancelledAt  *time.Time `gorm:"column:cancelled_at"`
	CreatedAt    time.Time  `gorm:"column:created_at"`
}

func (FlightBooking) TableName() string { return "flight_bookings" }

type RoomBooking struct {
	ID          uuid.UUID  `gorm:"column:room_booking_id;primaryKey"`
	OrderID     uuid.UUID  `gorm:"column:order_id"`
	RoomID      uuid.UUID  `gorm:"column:room_id"`
	Status      string     `gorm:"column:status"`
	StartDate   time.Time  `gorm:"column:start_date;type:date"`
	EndDate     time.Time  `gorm:"column:end_date;type:date"`
	Guests      int        `gorm:"column:guests"`
	Rooms       int        `gorm:"column:rooms"`
	TotalPrice  float64    `gorm:"column:total_price"`
	Currency    string     `gorm:"column:currency"`
	ExpiresAt   *time.Time `gorm:"column:expires_at"`
	CancelledAt *time.Time `gorm:"column:cancelled_at"`
	CreatedAt   time.Time  `gorm:"column:created_at"`
}

func (RoomBooking) TableName() string { return "room_bookings" }
