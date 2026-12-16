package api

import (
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/travelista/backend/internal/models"
)

func (a *App) loadFlightBookings(userID uuid.UUID) ([]bookingResponse, error) {
	flights := []flightBookingRow{}
	err := a.db.Raw(`
		SELECT fb.flight_booking_id AS id, fb.status, fb.created_at, fb.price_paid, fb.currency,
		       f.airline, f.flight_number, f.origin, f.destination, f.departure_time, f.arrival_time,
		       s.seat_number, p.full_name AS passenger
		FROM flight_bookings fb
		JOIN orders o ON o.order_id = fb.order_id
		JOIN flight_seats s ON s.flight_seat_id = fb.flight_seat_id
		JOIN flights f ON f.flight_id = s.flight_id
		JOIN passengers p ON p.passenger_id = fb.passenger_id
		WHERE o.user_id = ?
		ORDER BY fb.created_at DESC`, userID).Scan(&flights).Error
	if err != nil {
		return nil, err
	}

	out := make([]bookingResponse, 0, len(flights))
	for _, f := range flights {
		start, end := f.DepartureTime, f.ArrivalTime
		out = append(out, bookingResponse{
			ID:        f.ID,
			Category:  "flight",
			Status:    f.Status,
			Tab:       bookingTab(f.Status, end),
			Reference: reference("TRV", f.ID),
			BookedOn:  f.CreatedAt,
			TotalPaid: f.PricePaid,
			Currency:  f.Currency,
			Title:     f.Airline + " " + f.FlightNumber,
			Subtitle:  f.Origin + " → " + f.Destination,
			Start:     &start,
			End:       &end,
			Details: map[string]any{
				"origin":        f.Origin,
				"destination":   f.Destination,
				"departure":     f.DepartureTime,
				"arrival":       f.ArrivalTime,
				"seat_number":   f.SeatNumber,
				"passenger":     f.Passenger,
				"airline":       f.Airline,
				"flight_number": f.FlightNumber,
			},
		})
	}
	return out, nil
}

func (a *App) loadStayBookings(userID uuid.UUID) ([]bookingResponse, error) {
	stays := []stayBookingRow{}
	err := a.db.Raw(`
		SELECT rb.room_booking_id AS id, rb.status, rb.created_at, rb.total_price, rb.currency,
		       h.name AS hotel_name, r.name AS room_name, rb.start_date, rb.end_date,
		       rb.guests, rb.rooms
		FROM room_bookings rb
		JOIN orders o ON o.order_id = rb.order_id
		JOIN rooms r ON r.room_id = rb.room_id
		JOIN hotels h ON h.hotel_id = r.hotel_id
		WHERE o.user_id = ?
		ORDER BY rb.created_at DESC`, userID).Scan(&stays).Error
	if err != nil {
		return nil, err
	}

	out := make([]bookingResponse, 0, len(stays))
	for _, s := range stays {
		start, end := s.StartDate, s.EndDate
		out = append(out, bookingResponse{
			ID:        s.ID,
			Category:  "hotel",
			Status:    s.Status,
			Tab:       bookingTab(s.Status, end),
			Reference: reference("HTL", s.ID),
			BookedOn:  s.CreatedAt,
			TotalPaid: s.TotalPrice,
			Currency:  s.Currency,
			Title:     s.HotelName,
			Subtitle:  s.RoomName,
			Start:     &start,
			End:       &end,
			Details: map[string]any{
				"hotel_name": s.HotelName,
				"room_name":  s.RoomName,
				"check_in":   s.StartDate.Format("2006-01-02"),
				"check_out":  s.EndDate.Format("2006-01-02"),
				"guests":     s.Guests,
				"rooms":      s.Rooms,
			},
		})
	}
	return out, nil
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
