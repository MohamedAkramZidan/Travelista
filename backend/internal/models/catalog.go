package models

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

type Airport struct {
	IATACode string `gorm:"column:iata_code;primaryKey" json:"iata_code"`
	Name     string `gorm:"column:name" json:"name"`
	City     string `gorm:"column:city" json:"city"`
	Country  string `gorm:"column:country" json:"country"`
	Timezone string `gorm:"column:timezone" json:"timezone"`
}

func (Airport) TableName() string { return "airports" }

type Flight struct {
	ID            uuid.UUID `gorm:"column:flight_id;primaryKey" json:"flight_id"`
	Airline       string    `gorm:"column:airline" json:"airline"`
	FlightNumber  string    `gorm:"column:flight_number" json:"flight_number"`
	TotalSeats    int       `gorm:"column:total_seats" json:"total_seats"`
	Origin        string    `gorm:"column:origin" json:"origin"`
	Destination   string    `gorm:"column:destination" json:"destination"`
	DepartureTime time.Time `gorm:"column:departure_time" json:"departure_time"`
	ArrivalTime   time.Time `gorm:"column:arrival_time" json:"arrival_time"`
	CreatedAt     time.Time `gorm:"column:created_at" json:"created_at"`
	Aircraft      *string   `gorm:"column:aircraft" json:"aircraft"`
	Stops         int       `gorm:"column:stops" json:"stops"`
}

func (Flight) TableName() string { return "flights" }

type FlightSeat struct {
	ID         uuid.UUID `gorm:"column:flight_seat_id;primaryKey" json:"flight_seat_id"`
	FlightID   uuid.UUID `gorm:"column:flight_id" json:"flight_id"`
	SeatNumber string    `gorm:"column:seat_number" json:"seat_number"`
	CabinClass string    `gorm:"column:cabin_class" json:"cabin_class"`
	Price      float64   `gorm:"column:price" json:"price"`
	Currency   string    `gorm:"column:currency" json:"currency"`
}

func (FlightSeat) TableName() string { return "flight_seats" }

type Hotel struct {
	ID               uuid.UUID       `gorm:"column:hotel_id;primaryKey" json:"hotel_id"`
	Name             string          `gorm:"column:name" json:"name"`
	Street           string          `gorm:"column:street" json:"street"`
	City             string          `gorm:"column:city" json:"city"`
	Country          string          `gorm:"column:country" json:"country"`
	StarRating       *int            `gorm:"column:star_rating" json:"star_rating"`
	Neighbourhood    *string         `gorm:"column:neighbourhood" json:"neighbourhood"`
	PropertyType     *string         `gorm:"column:property_type" json:"property_type"`
	ReviewScore      *float64        `gorm:"column:review_score" json:"review_score"`
	ReviewCount      *int            `gorm:"column:review_count" json:"review_count"`
	ImageSrc         *string         `gorm:"column:image_src" json:"image_src"`
	ImageAlt         *string         `gorm:"column:image_alt" json:"image_alt"`
	Facilities       json.RawMessage `gorm:"column:facilities;type:jsonb" json:"facilities"`
	FreeCancellation bool            `gorm:"column:free_cancellation" json:"free_cancellation"`
}

func (Hotel) TableName() string { return "hotels" }

type Room struct {
	ID            uuid.UUID `gorm:"column:room_id;primaryKey" json:"room_id"`
	HotelID       uuid.UUID `gorm:"column:hotel_id" json:"hotel_id"`
	Name          string    `gorm:"column:name" json:"name"`
	RoomType      *string   `gorm:"column:room_type" json:"room_type"`
	Capacity      int       `gorm:"column:capacity" json:"capacity"`
	PricePerNight float64   `gorm:"column:price_per_night" json:"price_per_night"`
	TotalRooms    int       `gorm:"column:total_rooms" json:"total_rooms"`
	Currency      string    `gorm:"column:currency" json:"currency"`
}

func (Room) TableName() string { return "rooms" }
