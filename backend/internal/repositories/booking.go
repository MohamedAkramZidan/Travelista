package repositories

import (
	"context"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm/clause"

	"github.com/travelista/backend/internal/models"
)

func (r *Repository) CreatePassenger(ctx context.Context, passenger *models.Passenger) error {
	return r.conn(ctx).Create(passenger).Error
}

func (r *Repository) CreateFlightBooking(ctx context.Context, booking *models.FlightBooking) error {
	return r.conn(ctx).Create(booking).Error
}

func (r *Repository) CreateRoomBooking(ctx context.Context, booking *models.RoomBooking) error {
	return r.conn(ctx).Create(booking).Error
}

func (r *Repository) FindFlightBooking(ctx context.Context, id uuid.UUID) (*models.FlightBooking, error) {
	var booking models.FlightBooking
	if err := r.conn(ctx).Where("flight_booking_id = ?", id).First(&booking).Error; err != nil {
		return nil, err
	}
	return &booking, nil
}

func (r *Repository) FindRoomBooking(ctx context.Context, id uuid.UUID) (*models.RoomBooking, error) {
	var booking models.RoomBooking
	if err := r.conn(ctx).Where("room_booking_id = ?", id).First(&booking).Error; err != nil {
		return nil, err
	}
	return &booking, nil
}

func (r *Repository) LockFlightBooking(ctx context.Context, id uuid.UUID) (*models.FlightBooking, error) {
	var booking models.FlightBooking
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("flight_booking_id = ?", id).First(&booking).Error
	if err != nil {
		return nil, err
	}
	return &booking, nil
}

func (r *Repository) LockRoomBooking(ctx context.Context, id uuid.UUID) (*models.RoomBooking, error) {
	var booking models.RoomBooking
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("room_booking_id = ?", id).First(&booking).Error
	if err != nil {
		return nil, err
	}
	return &booking, nil
}

func (r *Repository) UpdateFlightBooking(ctx context.Context, id uuid.UUID, updates map[string]any) error {
	return r.conn(ctx).Model(&models.FlightBooking{}).
		Where("flight_booking_id = ?", id).Updates(updates).Error
}

func (r *Repository) UpdateRoomBooking(ctx context.Context, id uuid.UUID, updates map[string]any) error {
	return r.conn(ctx).Model(&models.RoomBooking{}).
		Where("room_booking_id = ?", id).Updates(updates).Error
}

func (r *Repository) UpdateFlightBookingsByOrder(ctx context.Context, orderID uuid.UUID, updates map[string]any) error {
	return r.conn(ctx).Model(&models.FlightBooking{}).
		Where("order_id = ?", orderID).Updates(updates).Error
}

func (r *Repository) UpdateRoomBookingsByOrder(ctx context.Context, orderID uuid.UUID, updates map[string]any) error {
	return r.conn(ctx).Model(&models.RoomBooking{}).
		Where("order_id = ?", orderID).Updates(updates).Error
}

func (r *Repository) UpdateHeldBookingsByOrder(ctx context.Context, orderID uuid.UUID, updates map[string]any) error {
	if err := r.conn(ctx).Model(&models.FlightBooking{}).
		Where("order_id = ? AND status = ?", orderID, models.BookingHeld).
		Updates(updates).Error; err != nil {
		return err
	}
	return r.conn(ctx).Model(&models.RoomBooking{}).
		Where("order_id = ? AND status = ?", orderID, models.BookingHeld).
		Updates(updates).Error
}

func (r *Repository) CountActiveFlightBookingsForOrder(ctx context.Context, orderID uuid.UUID) (int64, error) {
	var count int64
	err := r.conn(ctx).Model(&models.FlightBooking{}).
		Where("order_id = ? AND status IN ?", orderID,
			[]string{models.BookingHeld, models.BookingConfirmed}).
		Count(&count).Error
	return count, err
}

func (r *Repository) CountActiveRoomBookingsForOrder(ctx context.Context, orderID uuid.UUID) (int64, error) {
	var count int64
	err := r.conn(ctx).Model(&models.RoomBooking{}).
		Where("order_id = ? AND status IN ?", orderID,
			[]string{models.BookingHeld, models.BookingConfirmed}).
		Count(&count).Error
	return count, err
}

func (r *Repository) ListFlightBookingsByOrders(ctx context.Context, orderIDs []uuid.UUID) ([]models.FlightBooking, error) {
	if len(orderIDs) == 0 {
		return []models.FlightBooking{}, nil
	}
	var bookings []models.FlightBooking
	err := r.conn(ctx).Where("order_id IN ?", orderIDs).
		Order("created_at DESC").Find(&bookings).Error
	return bookings, err
}

func (r *Repository) ListRoomBookingsByOrders(ctx context.Context, orderIDs []uuid.UUID) ([]models.RoomBooking, error) {
	if len(orderIDs) == 0 {
		return []models.RoomBooking{}, nil
	}
	var bookings []models.RoomBooking
	err := r.conn(ctx).Where("order_id IN ?", orderIDs).
		Order("created_at DESC").Find(&bookings).Error
	return bookings, err
}

func (r *Repository) FindPassengersByIDs(ctx context.Context, ids []uuid.UUID) ([]models.Passenger, error) {
	if len(ids) == 0 {
		return []models.Passenger{}, nil
	}
	var passengers []models.Passenger
	err := r.conn(ctx).Where("passenger_id IN ?", ids).Find(&passengers).Error
	return passengers, err
}

// ListRoomBookingsByRoomAndDates returns active bookings for one room in the
// requested date range.
func (r *Repository) ListRoomBookingsByRoomAndDates(
	ctx context.Context,
	roomID uuid.UUID,
	checkIn, checkOut, now time.Time,
) ([]models.RoomBooking, error) {
	return r.ListActiveRoomBookingsByRoomsAndDates(ctx, []uuid.UUID{roomID}, checkIn, checkOut, now)
}
