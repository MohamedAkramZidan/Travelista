package repositories

import (
	"context"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm/clause"

	"github.com/travelista/backend/internal/models"
)

type FlightFilter struct {
	Origin        string
	Destination   string
	Airline       string
	DepartureFrom *time.Time
	DepartureTo   *time.Time
}

type HotelFilter struct {
	City     string
	Country  string
	MinStars *int
}

func (r *Repository) ListAirports(ctx context.Context) ([]models.Airport, error) {
	var airports []models.Airport
	err := r.conn(ctx).Order("city").Find(&airports).Error
	return airports, err
}

func (r *Repository) FindAirportsByCodes(ctx context.Context, codes []string) ([]models.Airport, error) {
	if len(codes) == 0 {
		return []models.Airport{}, nil
	}
	var airports []models.Airport
	err := r.conn(ctx).Where("iata_code IN ?", codes).Find(&airports).Error
	return airports, err
}

func (r *Repository) ListFlights(ctx context.Context, filter FlightFilter) ([]models.Flight, error) {
	query := r.conn(ctx).Model(&models.Flight{})
	if filter.Origin != "" {
		query = query.Where("origin = ?", filter.Origin)
	}
	if filter.Destination != "" {
		query = query.Where("destination = ?", filter.Destination)
	}
	if filter.Airline != "" {
		query = query.Where("airline ILIKE ?", "%"+filter.Airline+"%")
	}
	if filter.DepartureFrom != nil {
		query = query.Where("departure_time >= ?", *filter.DepartureFrom)
	}
	if filter.DepartureTo != nil {
		query = query.Where("departure_time < ?", *filter.DepartureTo)
	}
	var flights []models.Flight
	err := query.Order("departure_time").Find(&flights).Error
	return flights, err
}

func (r *Repository) GetFlight(ctx context.Context, id uuid.UUID) (*models.Flight, error) {
	var flight models.Flight
	if err := r.conn(ctx).Where("flight_id = ?", id).First(&flight).Error; err != nil {
		return nil, err
	}
	return &flight, nil
}

func (r *Repository) FindFlightsByIDs(ctx context.Context, ids []uuid.UUID) ([]models.Flight, error) {
	if len(ids) == 0 {
		return []models.Flight{}, nil
	}
	var flights []models.Flight
	err := r.conn(ctx).Where("flight_id IN ?", ids).Find(&flights).Error
	return flights, err
}

func (r *Repository) ListSeatsByFlights(ctx context.Context, flightIDs []uuid.UUID) ([]models.FlightSeat, error) {
	if len(flightIDs) == 0 {
		return []models.FlightSeat{}, nil
	}
	var seats []models.FlightSeat
	err := r.conn(ctx).Where("flight_id IN ?", flightIDs).Order("seat_number").Find(&seats).Error
	return seats, err
}

func (r *Repository) FindFlightSeatsByIDs(ctx context.Context, ids []uuid.UUID) ([]models.FlightSeat, error) {
	if len(ids) == 0 {
		return []models.FlightSeat{}, nil
	}
	var seats []models.FlightSeat
	err := r.conn(ctx).Where("flight_seat_id IN ?", ids).Find(&seats).Error
	return seats, err
}

func (r *Repository) LockFlightSeat(ctx context.Context, id uuid.UUID) (*models.FlightSeat, error) {
	var seat models.FlightSeat
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("flight_seat_id = ?", id).First(&seat).Error
	if err != nil {
		return nil, err
	}
	return &seat, nil
}

func (r *Repository) ListActiveFlightBookingsBySeats(ctx context.Context, seatIDs []uuid.UUID, now time.Time) ([]models.FlightBooking, error) {
	if len(seatIDs) == 0 {
		return []models.FlightBooking{}, nil
	}
	query := activeBookingQuery(r.conn(ctx).Where("flight_seat_id IN ?", seatIDs), now)
	var bookings []models.FlightBooking
	err := query.Find(&bookings).Error
	return bookings, err
}

func (r *Repository) ListHotels(ctx context.Context, filter HotelFilter) ([]models.Hotel, error) {
	query := r.conn(ctx).Model(&models.Hotel{})
	if filter.City != "" {
		query = query.Where("city ILIKE ?", "%"+filter.City+"%")
	}
	if filter.Country != "" {
		query = query.Where("country ILIKE ?", "%"+filter.Country+"%")
	}
	if filter.MinStars != nil {
		query = query.Where("star_rating >= ?", *filter.MinStars)
	}
	var hotels []models.Hotel
	err := query.Order("name").Find(&hotels).Error
	return hotels, err
}

func (r *Repository) GetHotel(ctx context.Context, id uuid.UUID) (*models.Hotel, error) {
	var hotel models.Hotel
	if err := r.conn(ctx).Where("hotel_id = ?", id).First(&hotel).Error; err != nil {
		return nil, err
	}
	return &hotel, nil
}

func (r *Repository) FindHotelsByIDs(ctx context.Context, ids []uuid.UUID) ([]models.Hotel, error) {
	if len(ids) == 0 {
		return []models.Hotel{}, nil
	}
	var hotels []models.Hotel
	err := r.conn(ctx).Where("hotel_id IN ?", ids).Find(&hotels).Error
	return hotels, err
}

func (r *Repository) ListRoomsByHotels(ctx context.Context, hotelIDs []uuid.UUID) ([]models.Room, error) {
	if len(hotelIDs) == 0 {
		return []models.Room{}, nil
	}
	var rooms []models.Room
	err := r.conn(ctx).Where("hotel_id IN ?", hotelIDs).Find(&rooms).Error
	return rooms, err
}

func (r *Repository) ListRoomsByHotel(ctx context.Context, hotelID uuid.UUID, minCapacity int) ([]models.Room, error) {
	query := r.conn(ctx).Where("hotel_id = ?", hotelID)
	if minCapacity > 0 {
		query = query.Where("capacity >= ?", minCapacity)
	}
	var rooms []models.Room
	err := query.Order("price_per_night").Find(&rooms).Error
	return rooms, err
}

func (r *Repository) FindRoomsByIDs(ctx context.Context, ids []uuid.UUID) ([]models.Room, error) {
	if len(ids) == 0 {
		return []models.Room{}, nil
	}
	var rooms []models.Room
	err := r.conn(ctx).Where("room_id IN ?", ids).Find(&rooms).Error
	return rooms, err
}

func (r *Repository) LockRoom(ctx context.Context, id uuid.UUID) (*models.Room, error) {
	var room models.Room
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("room_id = ?", id).First(&room).Error
	if err != nil {
		return nil, err
	}
	return &room, nil
}

func (r *Repository) ListActiveRoomBookingsByRoomsAndDates(
	ctx context.Context,
	roomIDs []uuid.UUID,
	checkIn, checkOut, now time.Time,
) ([]models.RoomBooking, error) {
	if len(roomIDs) == 0 {
		return []models.RoomBooking{}, nil
	}
	query := r.conn(ctx).
		Where("room_id IN ?", roomIDs).
		Where("start_date < ?", checkOut).
		Where("end_date > ?", checkIn)
	query = activeBookingQuery(query, now)
	var bookings []models.RoomBooking
	err := query.Find(&bookings).Error
	return bookings, err
}

func (r *Repository) ExpireHeldFlightBookings(ctx context.Context, seatID uuid.UUID, now time.Time) error {
	return r.conn(ctx).Model(&models.FlightBooking{}).
		Where("flight_seat_id = ? AND status = ? AND expires_at IS NOT NULL AND expires_at <= ?",
			seatID, models.BookingHeld, now).
		Update("status", models.BookingExpired).Error
}
