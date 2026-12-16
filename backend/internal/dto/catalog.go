package dto

import (
	"time"

	"github.com/travelista/backend/internal/models"
)

type FlightRow struct {
	FlightID        string    `json:"flight_id"`
	Airline         string    `json:"airline"`
	FlightNumber    string    `json:"flight_number"`
	TotalSeats      int       `json:"total_seats"`
	Origin          string    `json:"origin"`
	OriginCity      string    `json:"origin_city"`
	OriginName      string    `json:"origin_name"`
	Destination     string    `json:"destination"`
	DestinationCity string    `json:"destination_city"`
	DestinationName string    `json:"destination_name"`
	DepartureTime   time.Time `json:"departure_time"`
	ArrivalTime     time.Time `json:"arrival_time"`
	Aircraft        *string   `json:"aircraft"`
	Stops           int       `json:"stops"`
	PriceFrom       float64   `json:"price_from"`
	Currency        string    `json:"currency"`
	SeatsAvailable  int       `json:"seats_available"`
}

type SeatRow struct {
	models.FlightSeat
	Status string `json:"status"`
	Row    int    `json:"row"`
	Column string `json:"column"`
}

type HotelRow struct {
	models.Hotel
	PriceFrom float64 `json:"price_from"`
	Currency  string  `json:"currency"`
	RoomTypes int     `json:"room_types"`
}

type RoomAvailability struct {
	models.Room
	Available int `json:"available"`
}

type HotelDetailResponse struct {
	Hotel HotelRow           `json:"hotel"`
	Rooms []RoomAvailability `json:"rooms"`
}
