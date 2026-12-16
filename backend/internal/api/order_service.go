package api

import (
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/models"
)

// buildOrder runs inside the idempotent transaction: it prices the items from
// the database (never from the client), reserves the inventory and writes the
// order with its held bookings.
func (a *App) buildOrder(tx *gorm.DB, userID uuid.UUID, req createOrderRequest) (*orderResponse, error) {
	orderID := uuid.New()
	expiresAt := time.Now().Add(a.cfg.Payment.CheckoutTTL)
	total := 0.0
	currency := strings.ToUpper(strings.TrimSpace(req.Currency))
	items := make([]any, 0, len(req.Items))

	// The order row is written first so the bookings can reference it through
	// their foreign keys inside the same transaction.
	order := models.Order{
		ID:          orderID,
		UserID:      userID,
		Status:      models.OrderPending,
		TotalAmount: 0,
		Currency:    "USD",
		ExpiresAt:   expiresAt,
	}
	if err := tx.Create(&order).Error; err != nil {
		return nil, err
	}

	for _, item := range req.Items {
		switch item.Type {
		case "flight":
			flight, price, err := a.reserveFlight(tx, orderID, userID, item, expiresAt)
			if err != nil {
				return nil, err
			}
			items = append(items, flight)
			total += price
			currency = flight.Currency
		case "hotel":
			stay, price, err := a.reserveRoom(tx, orderID, userID, item, expiresAt)
			if err != nil {
				return nil, err
			}
			items = append(items, stay)
			total += price
			currency = stay.Currency
		default:
			return nil, &apiError{status: fiber.StatusUnprocessableEntity, code: "invalid_item_type",
				message: "Each item must be a flight or a hotel."}
		}
	}

	if currency == "" {
		currency = "USD"
	}
	order.TotalAmount = total
	order.Currency = currency
	if err := tx.Model(&models.Order{}).Where("order_id = ?", orderID).
		Updates(map[string]any{"total_amount": total, "currency": currency}).Error; err != nil {
		return nil, err
	}

	return &orderResponse{
		OrderID:     order.ID,
		Status:      order.Status,
		Currency:    order.Currency,
		TotalAmount: order.TotalAmount,
		ExpiresAt:   order.ExpiresAt,
		CreatedAt:   order.CreatedAt,
		Items:       items,
	}, nil
}

func (a *App) reserveFlight(tx *gorm.DB, orderID, userID uuid.UUID, item orderItemRequest, expiresAt time.Time) (*flightItem, float64, error) {
	seatID, ok := parseID(item.FlightSeatID)
	if !ok || item.Passenger == nil {
		return nil, 0, &apiError{status: fiber.StatusUnprocessableEntity, code: "invalid_flight_item",
			message: "A flight item needs flight_seat_id and passenger details."}
	}
	dob, err := parseDate(item.Passenger.DateOfBirth)
	if err != nil || strings.TrimSpace(item.Passenger.FullName) == "" {
		return nil, 0, &apiError{status: fiber.StatusUnprocessableEntity, code: "invalid_passenger",
			message: "Passenger full name and date of birth (YYYY-MM-DD) are required."}
	}

	var seat struct {
		models.FlightSeat
		Airline       string
		FlightNumber  string
		Origin        string
		Destination   string
		DepartureTime time.Time
		ArrivalTime   time.Time
	}
	err = tx.Raw(`
		SELECT s.flight_seat_id, s.flight_id, s.seat_number, s.cabin_class, s.price, s.currency,
		       f.airline, f.flight_number, f.origin, f.destination, f.departure_time, f.arrival_time
		FROM flight_seats s
		JOIN flights f ON f.flight_id = s.flight_id
		WHERE s.flight_seat_id = ?
		FOR UPDATE`, seatID).Scan(&seat).Error
	if err != nil {
		return nil, 0, err
	}
	if seat.ID == uuid.Nil {
		return nil, 0, &apiError{status: fiber.StatusNotFound, code: "seat_not_found", message: "That seat does not exist."}
	}
	if seat.DepartureTime.Before(time.Now()) {
		return nil, 0, &apiError{status: fiber.StatusConflict, code: "flight_departed", message: "That flight has already departed."}
	}

	// The partial unique index covers every held row, including holds whose
	// checkout window has passed. Release those first so the seat can be sold
	// again instead of failing with a spurious "seat taken".
	if err := tx.Model(&models.FlightBooking{}).
		Where("flight_seat_id = ? AND status = ? AND expires_at IS NOT NULL AND expires_at <= now()", seatID, models.BookingHeld).
		Update("status", models.BookingExpired).Error; err != nil {
		return nil, 0, err
	}

	passenger := models.Passenger{
		ID:             uuid.New(),
		UserID:         userID,
		FullName:       strings.TrimSpace(item.Passenger.FullName),
		DateOfBirth:    dob,
		Nationality:    optional(item.Passenger.Nationality),
		DocumentType:   optional(item.Passenger.DocumentType),
		DocumentNumber: optional(item.Passenger.DocumentNumber),
	}
	if err := tx.Create(&passenger).Error; err != nil {
		return nil, 0, err
	}

	booking := models.FlightBooking{
		ID:           uuid.New(),
		OrderID:      orderID,
		FlightSeatID: seat.ID,
		PassengerID:  passenger.ID,
		Status:       models.BookingHeld,
		PricePaid:    seat.Price,
		Currency:     seat.Currency,
		ExpiresAt:    &expiresAt,
	}
	if err := tx.Create(&booking).Error; err != nil {
		if database.IsUniqueViolation(err) {
			return nil, 0, &apiError{status: fiber.StatusConflict, code: "seat_taken", message: "That seat was just booked by someone else."}
		}
		return nil, 0, err
	}

	return &flightItem{
		Type:            "flight",
		FlightBookingID: booking.ID,
		Status:          booking.Status,
		SeatNumber:      seat.SeatNumber,
		CabinClass:      seat.CabinClass,
		Airline:         seat.Airline,
		FlightNumber:    seat.FlightNumber,
		Origin:          seat.Origin,
		Destination:     seat.Destination,
		DepartureTime:   seat.DepartureTime,
		ArrivalTime:     seat.ArrivalTime,
		PassengerName:   passenger.FullName,
		Price:           seat.Price,
		Currency:        seat.Currency,
	}, seat.Price, nil
}

func (a *App) reserveRoom(tx *gorm.DB, orderID, userID uuid.UUID, item orderItemRequest, expiresAt time.Time) (*hotelItem, float64, error) {
	roomID, ok := parseID(item.RoomID)
	checkIn, errIn := parseDate(item.CheckIn)
	checkOut, errOut := parseDate(item.CheckOut)
	if !ok || errIn != nil || errOut != nil || !checkOut.After(checkIn) {
		return nil, 0, &apiError{status: fiber.StatusUnprocessableEntity, code: "invalid_hotel_item",
			message: "A hotel item needs room_id, check_in, check_out (YYYY-MM-DD) with check_out after check_in."}
	}
	rooms := item.Rooms
	if rooms < 1 {
		rooms = 1
	}
	guests := item.Guests
	if guests < 1 {
		guests = 1
	}

	var room struct {
		models.Room
		HotelName string
	}
	err := tx.Raw(`
		SELECT r.room_id, r.hotel_id, r.name, r.room_type, r.capacity, r.price_per_night,
		       r.total_rooms, r.currency, h.name AS hotel_name
		FROM rooms r JOIN hotels h ON h.hotel_id = r.hotel_id
		WHERE r.room_id = ?
		FOR UPDATE`, roomID).Scan(&room).Error
	if err != nil {
		return nil, 0, err
	}
	if room.ID == uuid.Nil {
		return nil, 0, &apiError{status: fiber.StatusNotFound, code: "room_not_found", message: "That room does not exist."}
	}
	if guests > room.Capacity*rooms {
		return nil, 0, &apiError{status: fiber.StatusUnprocessableEntity, code: "capacity_exceeded",
			message: "The selected room does not fit that many guests."}
	}

	var booked int
	if err := tx.Raw(`
		SELECT COALESCE(SUM(rb.rooms), 0) FROM room_bookings rb
		WHERE rb.room_id = ? AND `+activeBookings("rb")+` AND rb.start_date < ? AND rb.end_date > ?`,
		roomID, checkOut, checkIn).Scan(&booked).Error; err != nil {
		return nil, 0, err
	}
	if booked+rooms > room.TotalRooms {
		return nil, 0, &apiError{status: fiber.StatusConflict, code: "room_unavailable",
			message: "Those rooms are no longer available for the selected dates."}
	}

	nights := int(checkOut.Sub(checkIn).Hours() / 24)
	if nights < 1 {
		nights = 1
	}
	totalPrice := room.PricePerNight * float64(nights) * float64(rooms)

	booking := models.RoomBooking{
		ID:         uuid.New(),
		OrderID:    orderID,
		RoomID:     room.ID,
		Status:     models.BookingHeld,
		StartDate:  checkIn,
		EndDate:    checkOut,
		Guests:     guests,
		Rooms:      rooms,
		TotalPrice: totalPrice,
		Currency:   room.Currency,
		ExpiresAt:  &expiresAt,
	}
	if err := tx.Create(&booking).Error; err != nil {
		return nil, 0, err
	}

	return &hotelItem{
		Type:          "hotel",
		RoomBookingID: booking.ID,
		Status:        booking.Status,
		HotelName:     room.HotelName,
		RoomName:      room.Name,
		CheckIn:       checkIn.Format("2006-01-02"),
		CheckOut:      checkOut.Format("2006-01-02"),
		Nights:        nights,
		Guests:        guests,
		Rooms:         rooms,
		TotalPrice:    totalPrice,
		Currency:      room.Currency,
	}, totalPrice, nil
}
