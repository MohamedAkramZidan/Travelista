package services

import (
	"context"
	"errors"
	"sort"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/repositories"
)

type BookingService struct {
	repo *repositories.Repository
	txm  *database.TxManager
}

func NewBookingService(repo *repositories.Repository, txm *database.TxManager) *BookingService {
	return &BookingService{repo: repo, txm: txm}
}

func (s *BookingService) ListBookings(ctx context.Context, userID uuid.UUID, tab string, page, limit int) ([]dto.BookingResponse, int, error) {
	orderIDs, err := s.repo.OrderIDsByUser(ctx, userID)
	if err != nil {
		return nil, 0, internalError("Could not load the flight bookings.")
	}
	flights, err := s.loadFlightBookings(ctx, orderIDs)
	if err != nil {
		return nil, 0, internalError("Could not load the flight bookings.")
	}
	stays, err := s.loadStayBookings(ctx, orderIDs)
	if err != nil {
		return nil, 0, internalError("Could not load the hotel bookings.")
	}

	bookings := make([]dto.BookingResponse, 0, len(flights)+len(stays))
	bookings = append(bookings, flights...)
	bookings = append(bookings, stays...)

	if tab != "" {
		filtered := bookings[:0]
		for _, booking := range bookings {
			if booking.Tab == tab {
				filtered = append(filtered, booking)
			}
		}
		bookings = filtered
	}
	sort.Slice(bookings, func(i, j int) bool {
		return bookings[i].BookedOn.After(bookings[j].BookedOn)
	})

	total := len(bookings)
	return paginate(bookings, page, limit), total, nil
}

func (s *BookingService) loadFlightBookings(ctx context.Context, orderIDs []uuid.UUID) ([]dto.BookingResponse, error) {
	bookings, err := s.repo.ListFlightBookingsByOrders(ctx, orderIDs)
	if err != nil {
		return nil, err
	}
	seatIDs := make([]uuid.UUID, 0, len(bookings))
	passengerIDs := make([]uuid.UUID, 0, len(bookings))
	for _, booking := range bookings {
		seatIDs = append(seatIDs, booking.FlightSeatID)
		passengerIDs = append(passengerIDs, booking.PassengerID)
	}
	seats, err := s.repo.FindFlightSeatsByIDs(ctx, seatIDs)
	if err != nil {
		return nil, err
	}
	seatByID := make(map[uuid.UUID]models.FlightSeat, len(seats))
	flightIDs := make([]uuid.UUID, 0, len(seats))
	for _, seat := range seats {
		seatByID[seat.ID] = seat
		flightIDs = append(flightIDs, seat.FlightID)
	}
	flights, err := s.repo.FindFlightsByIDs(ctx, flightIDs)
	if err != nil {
		return nil, err
	}
	flightByID := make(map[uuid.UUID]models.Flight, len(flights))
	for _, flight := range flights {
		flightByID[flight.ID] = flight
	}
	passengers, err := s.repo.FindPassengersByIDs(ctx, passengerIDs)
	if err != nil {
		return nil, err
	}
	passengerByID := make(map[uuid.UUID]models.Passenger, len(passengers))
	for _, passenger := range passengers {
		passengerByID[passenger.ID] = passenger
	}

	out := make([]dto.BookingResponse, 0, len(bookings))
	for _, booking := range bookings {
		seat, hasSeat := seatByID[booking.FlightSeatID]
		if !hasSeat {
			continue
		}
		flight, hasFlight := flightByID[seat.FlightID]
		if !hasFlight {
			continue
		}
		passenger, hasPassenger := passengerByID[booking.PassengerID]
		if !hasPassenger {
			continue
		}
		start, end := flight.DepartureTime, flight.ArrivalTime
		out = append(out, dto.BookingResponse{
			ID:        booking.ID,
			Category:  "flight",
			Status:    booking.Status,
			Tab:       bookingTab(booking.Status, end),
			Reference: reference("TRV", booking.ID),
			BookedOn:  booking.CreatedAt,
			TotalPaid: booking.PricePaid,
			Currency:  booking.Currency,
			Title:     flight.Airline + " " + flight.FlightNumber,
			Subtitle:  flight.Origin + " → " + flight.Destination,
			Start:     &start,
			End:       &end,
			Details: map[string]any{
				"origin":        flight.Origin,
				"destination":   flight.Destination,
				"departure":     flight.DepartureTime,
				"arrival":       flight.ArrivalTime,
				"seat_number":   seat.SeatNumber,
				"passenger":     passenger.FullName,
				"airline":       flight.Airline,
				"flight_number": flight.FlightNumber,
			},
		})
	}
	return out, nil
}

func (s *BookingService) loadStayBookings(ctx context.Context, orderIDs []uuid.UUID) ([]dto.BookingResponse, error) {
	bookings, err := s.repo.ListRoomBookingsByOrders(ctx, orderIDs)
	if err != nil {
		return nil, err
	}
	roomIDs := make([]uuid.UUID, 0, len(bookings))
	for _, booking := range bookings {
		roomIDs = append(roomIDs, booking.RoomID)
	}
	rooms, err := s.repo.FindRoomsByIDs(ctx, roomIDs)
	if err != nil {
		return nil, err
	}
	roomByID := make(map[uuid.UUID]models.Room, len(rooms))
	hotelIDs := make([]uuid.UUID, 0, len(rooms))
	for _, room := range rooms {
		roomByID[room.ID] = room
		hotelIDs = append(hotelIDs, room.HotelID)
	}
	hotels, err := s.repo.FindHotelsByIDs(ctx, hotelIDs)
	if err != nil {
		return nil, err
	}
	hotelByID := make(map[uuid.UUID]models.Hotel, len(hotels))
	for _, hotel := range hotels {
		hotelByID[hotel.ID] = hotel
	}

	out := make([]dto.BookingResponse, 0, len(bookings))
	for _, booking := range bookings {
		room, hasRoom := roomByID[booking.RoomID]
		if !hasRoom {
			continue
		}
		hotel, hasHotel := hotelByID[room.HotelID]
		if !hasHotel {
			continue
		}
		start, end := booking.StartDate, booking.EndDate
		out = append(out, dto.BookingResponse{
			ID:        booking.ID,
			Category:  "hotel",
			Status:    booking.Status,
			Tab:       bookingTab(booking.Status, end),
			Reference: reference("HTL", booking.ID),
			BookedOn:  booking.CreatedAt,
			TotalPaid: booking.TotalPrice,
			Currency:  booking.Currency,
			Title:     hotel.Name,
			Subtitle:  room.Name,
			Start:     &start,
			End:       &end,
			Details: map[string]any{
				"hotel_name": hotel.Name,
				"room_name":  room.Name,
				"check_in":   booking.StartDate.Format("2006-01-02"),
				"check_out":  booking.EndDate.Format("2006-01-02"),
				"guests":     booking.Guests,
				"rooms":      booking.Rooms,
			},
		})
	}
	return out, nil
}

func (s *BookingService) GetBooking(ctx context.Context, userID, bookingID uuid.UUID) (*dto.BookingSummary, error) {
	flight, err := s.repo.FindFlightBooking(ctx, bookingID)
	if err == nil {
		order, orderErr := s.repo.GetOrderForUser(ctx, flight.OrderID, userID)
		if orderErr == nil && order != nil {
			return &dto.BookingSummary{
				ID:        flight.ID,
				Category:  "flight",
				Status:    flight.Status,
				Reference: reference("TRV", flight.ID),
				BookedOn:  flight.CreatedAt,
				TotalPaid: flight.PricePaid,
				Currency:  flight.Currency,
			}, nil
		}
		if orderErr != nil && !errors.Is(orderErr, gorm.ErrRecordNotFound) {
			return nil, internalError("Could not load the booking.")
		}
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, internalError("Could not load the booking.")
	}

	stay, err := s.repo.FindRoomBooking(ctx, bookingID)
	if err == nil {
		order, orderErr := s.repo.GetOrderForUser(ctx, stay.OrderID, userID)
		if orderErr == nil && order != nil {
			return &dto.BookingSummary{
				ID:        stay.ID,
				Category:  "hotel",
				Status:    stay.Status,
				Reference: reference("HTL", stay.ID),
				BookedOn:  stay.CreatedAt,
				TotalPaid: stay.TotalPrice,
				Currency:  stay.Currency,
			}, nil
		}
		if orderErr != nil && !errors.Is(orderErr, gorm.ErrRecordNotFound) {
			return nil, internalError("Could not load the booking.")
		}
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, internalError("Could not load the booking.")
	}
	return nil, notFoundError("not_found", "Booking not found.")
}

func (s *BookingService) CancelBooking(ctx context.Context, userID, bookingID uuid.UUID) error {
	return s.txm.Do(ctx, func(tx *gorm.DB) error {
		repo := s.repo.WithTx(tx)
		now := time.Now()

		flight, err := repo.LockFlightBooking(ctx, bookingID)
		if err == nil {
			order, orderErr := repo.GetOrderForUser(ctx, flight.OrderID, userID)
			if orderErr != nil {
				return notFoundError("booking_not_found", "Booking not found.")
			}
			if flight.Status == models.BookingCancelled {
				return nil
			}
			if err := repo.UpdateFlightBooking(ctx, bookingID, map[string]any{
				"status":       models.BookingCancelled,
				"cancelled_at": now,
			}); err != nil {
				return err
			}
			return s.closeOrderIfEmpty(ctx, repo, order, now)
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}

		stay, err := repo.LockRoomBooking(ctx, bookingID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return notFoundError("booking_not_found", "Booking not found.")
			}
			return err
		}
		order, err := repo.GetOrderForUser(ctx, stay.OrderID, userID)
		if err != nil {
			return notFoundError("booking_not_found", "Booking not found.")
		}
		if stay.Status == models.BookingCancelled {
			return nil
		}
		if err := repo.UpdateRoomBooking(ctx, bookingID, map[string]any{
			"status":       models.BookingCancelled,
			"cancelled_at": now,
		}); err != nil {
			return err
		}
		return s.closeOrderIfEmpty(ctx, repo, order, now)
	})
}

// closeOrderIfEmpty cancels the order (and refunds a paid payment) once every
// booking in it is cancelled.
func (s *BookingService) closeOrderIfEmpty(
	ctx context.Context,
	repo *repositories.Repository,
	order *models.Order,
	now time.Time,
) error {
	active, err := repo.CountActiveFlightBookingsForOrder(ctx, order.ID)
	if err != nil {
		return err
	}
	if active > 0 {
		return nil
	}
	active, err = repo.CountActiveRoomBookingsForOrder(ctx, order.ID)
	if err != nil {
		return err
	}
	if active > 0 {
		return nil
	}

	if err := repo.UpdateOrder(ctx, order.ID, map[string]any{
		"status":     models.OrderCancelled,
		"updated_at": now,
	}); err != nil {
		return err
	}

	paid, err := repo.FindPaidPaymentForOrder(ctx, order.ID)
	if err != nil {
		return nil
	}
	if err := repo.UpdatePayment(ctx, paid.ID, map[string]any{
		"status":     models.PaymentRefunded,
		"updated_at": now,
	}); err != nil {
		return err
	}
	return recordEvent(ctx, repo, paid.ID, &paid.Status, models.PaymentRefunded, "booking_cancel")
}

func bookingTab(status string, end time.Time) string {
	switch status {
	case models.BookingCancelled, models.BookingExpired:
		return "cancelled"
	case models.BookingConfirmed:
		if end.Before(time.Now()) {
			return "completed"
		}
		return "upcoming"
	default: // held
		return "upcoming"
	}
}

func reference(prefix string, id uuid.UUID) string {
	compact := strings.ToUpper(strings.ReplaceAll(id.String(), "-", ""))
	if len(compact) < 6 {
		return prefix + "-" + compact
	}
	return prefix + "-" + compact[:6]
}
