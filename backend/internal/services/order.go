package services

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/idempotency"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/repositories"
	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/validation"
)

type OrderService struct {
	repo        *repositories.Repository
	txm         *database.TxManager
	checkoutTTL time.Duration
}

func NewOrderService(repo *repositories.Repository, txm *database.TxManager, checkoutTTL time.Duration) *OrderService {
	return &OrderService{repo: repo, txm: txm, checkoutTTL: checkoutTTL}
}

func (s *OrderService) CreateOrder(
	ctx context.Context,
	userID uuid.UUID,
	key string,
	rawBody []byte,
	req dto.CreateOrderRequest,
) (*idempotency.Outcome, error) {
	return idempotency.Run(ctx, s.txm, userID, key, "create_order", idempotency.Hash(rawBody),
		func(tx *gorm.DB) (*response.Body, error) {
			order, err := s.buildOrder(ctx, s.repo.WithTx(tx), userID, req)
			if err != nil {
				return nil, err
			}
			return &response.Body{
				IsSuccess:  true,
				StatusCode: http.StatusCreated,
				Data:       order,
				Message:    "Order created",
			}, nil
		})
}

// buildOrder runs inside the idempotent transaction: it prices the items from
// the database (never from the client), reserves the inventory and writes the
// order with its held bookings.
func (s *OrderService) buildOrder(
	ctx context.Context,
	repo *repositories.Repository,
	userID uuid.UUID,
	req dto.CreateOrderRequest,
) (*dto.OrderResponse, error) {
	orderID := uuid.New()
	expiresAt := time.Now().Add(s.checkoutTTL)
	total := 0.0
	currency := strings.ToUpper(strings.TrimSpace(req.Currency))
	items := make([]any, 0, len(req.Items))

	order := models.Order{
		ID:          orderID,
		UserID:      userID,
		Status:      models.OrderPending,
		TotalAmount: 0,
		Currency:    "USD",
		ExpiresAt:   expiresAt,
	}
	if err := repo.CreateOrder(ctx, &order); err != nil {
		return nil, err
	}

	for _, item := range req.Items {
		switch item.Type {
		case "flight":
			flight, price, err := s.reserveFlight(ctx, repo, orderID, userID, item, expiresAt)
			if err != nil {
				return nil, err
			}
			items = append(items, flight)
			total += price
			currency = flight.Currency
		case "hotel":
			stay, price, err := s.reserveRoom(ctx, repo, orderID, item, expiresAt)
			if err != nil {
				return nil, err
			}
			items = append(items, stay)
			total += price
			currency = stay.Currency
		default:
			return nil, unprocessableError("invalid_item_type", "Each item must be a flight or a hotel.")
		}
	}

	if currency == "" {
		currency = "USD"
	}
	order.TotalAmount = total
	order.Currency = currency
	if err := repo.UpdateOrder(ctx, orderID, map[string]any{
		"total_amount": total,
		"currency":     currency,
	}); err != nil {
		return nil, err
	}

	return &dto.OrderResponse{
		OrderID:     order.ID,
		Status:      order.Status,
		Currency:    order.Currency,
		TotalAmount: order.TotalAmount,
		ExpiresAt:   order.ExpiresAt,
		CreatedAt:   order.CreatedAt,
		Items:       items,
	}, nil
}

func (s *OrderService) reserveFlight(
	ctx context.Context,
	repo *repositories.Repository,
	orderID, userID uuid.UUID,
	item dto.OrderItemRequest,
	expiresAt time.Time,
) (*dto.FlightItem, float64, error) {
	seatID, ok := validation.ParseUUID(item.FlightSeatID)
	if !ok || item.Passenger == nil {
		return nil, 0, unprocessableError("invalid_flight_item",
			"A flight item needs flight_seat_id and passenger details.")
	}
	dob, err := validation.ParseDate(item.Passenger.DateOfBirth)
	if err != nil || strings.TrimSpace(item.Passenger.FullName) == "" {
		return nil, 0, unprocessableError("invalid_passenger",
			"Passenger full name and date of birth (YYYY-MM-DD) are required.")
	}

	seat, err := repo.LockFlightSeat(ctx, seatID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, notFoundError("seat_not_found", "That seat does not exist.")
		}
		return nil, 0, err
	}
	flight, err := repo.GetFlight(ctx, seat.FlightID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, notFoundError("seat_not_found", "That seat does not exist.")
		}
		return nil, 0, err
	}
	if flight.DepartureTime.Before(time.Now()) {
		return nil, 0, conflictError("flight_departed", "That flight has already departed.")
	}

	// The partial unique index covers every held row, including holds whose
	// checkout window has passed. Release those first so the seat can be sold
	// again instead of failing with a spurious "seat taken".
	if err := repo.ExpireHeldFlightBookings(ctx, seatID, time.Now()); err != nil {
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
	if err := repo.CreatePassenger(ctx, &passenger); err != nil {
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
	if err := repo.CreateFlightBooking(ctx, &booking); err != nil {
		if database.IsUniqueViolation(err) {
			return nil, 0, conflictError("seat_taken", "That seat was just booked by someone else.")
		}
		return nil, 0, err
	}

	return &dto.FlightItem{
		Type:            "flight",
		FlightBookingID: booking.ID,
		Status:          booking.Status,
		SeatNumber:      seat.SeatNumber,
		CabinClass:      seat.CabinClass,
		Airline:         flight.Airline,
		FlightNumber:    flight.FlightNumber,
		Origin:          flight.Origin,
		Destination:     flight.Destination,
		DepartureTime:   flight.DepartureTime,
		ArrivalTime:     flight.ArrivalTime,
		PassengerName:   passenger.FullName,
		Price:           seat.Price,
		Currency:        seat.Currency,
	}, seat.Price, nil
}

func (s *OrderService) reserveRoom(
	ctx context.Context,
	repo *repositories.Repository,
	orderID uuid.UUID,
	item dto.OrderItemRequest,
	expiresAt time.Time,
) (*dto.HotelItem, float64, error) {
	roomID, ok := validation.ParseUUID(item.RoomID)
	checkIn, errIn := validation.ParseDate(item.CheckIn)
	checkOut, errOut := validation.ParseDate(item.CheckOut)
	if !ok || errIn != nil || errOut != nil || !checkOut.After(checkIn) {
		return nil, 0, unprocessableError("invalid_hotel_item",
			"A hotel item needs room_id, check_in, check_out (YYYY-MM-DD) with check_out after check_in.")
	}
	rooms := item.Rooms
	if rooms < 1 {
		rooms = 1
	}
	guests := item.Guests
	if guests < 1 {
		guests = 1
	}

	room, err := repo.LockRoom(ctx, roomID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, notFoundError("room_not_found", "That room does not exist.")
		}
		return nil, 0, err
	}
	hotel, err := repo.GetHotel(ctx, room.HotelID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, notFoundError("room_not_found", "That room does not exist.")
		}
		return nil, 0, err
	}
	if guests > room.Capacity*rooms {
		return nil, 0, unprocessableError("capacity_exceeded",
			"The selected room does not fit that many guests.")
	}

	existing, err := repo.ListRoomBookingsByRoomAndDates(ctx, roomID, checkIn, checkOut, time.Now())
	if err != nil {
		return nil, 0, err
	}
	booked := 0
	for _, booking := range existing {
		booked += booking.Rooms
	}
	if booked+rooms > room.TotalRooms {
		return nil, 0, conflictError("room_unavailable",
			"Those rooms are no longer available for the selected dates.")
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
	if err := repo.CreateRoomBooking(ctx, &booking); err != nil {
		return nil, 0, err
	}

	return &dto.HotelItem{
		Type:          "hotel",
		RoomBookingID: booking.ID,
		Status:        booking.Status,
		HotelName:     hotel.Name,
		RoomName:      room.Name,
		CheckIn:       checkIn.Format(validation.DateLayout),
		CheckOut:      checkOut.Format(validation.DateLayout),
		Nights:        nights,
		Guests:        guests,
		Rooms:         rooms,
		TotalPrice:    totalPrice,
		Currency:      room.Currency,
	}, totalPrice, nil
}

func (s *OrderService) ListOrders(ctx context.Context, userID uuid.UUID, page, limit, offset int) ([]dto.OrderResponse, int, error) {
	total, err := s.repo.CountOrdersByUser(ctx, userID)
	if err != nil {
		return nil, 0, internalError("Could not count the orders.")
	}
	orders, err := s.repo.ListOrdersByUser(ctx, userID, limit, offset)
	if err != nil {
		return nil, 0, internalError("Could not load the orders.")
	}

	out := make([]dto.OrderResponse, 0, len(orders))
	for _, order := range orders {
		detail, detailErr := s.orderDetail(ctx, userID, order.ID)
		if detailErr != nil {
			continue
		}
		out = append(out, *detail)
	}
	return out, int(total), nil
}

func (s *OrderService) GetOrder(ctx context.Context, userID, orderID uuid.UUID) (*dto.OrderResponse, error) {
	return s.orderDetail(ctx, userID, orderID)
}

func (s *OrderService) orderDetail(ctx context.Context, userID, orderID uuid.UUID) (*dto.OrderResponse, error) {
	order, err := s.repo.GetOrderForUser(ctx, orderID, userID)
	if err != nil {
		return nil, err
	}

	flightBookings, err := s.repo.ListFlightBookingsByOrders(ctx, []uuid.UUID{orderID})
	if err != nil {
		return nil, err
	}
	seatIDs := make([]uuid.UUID, 0, len(flightBookings))
	passengerIDs := make([]uuid.UUID, 0, len(flightBookings))
	for _, booking := range flightBookings {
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

	roomBookings, err := s.repo.ListRoomBookingsByOrders(ctx, []uuid.UUID{orderID})
	if err != nil {
		return nil, err
	}
	roomIDs := make([]uuid.UUID, 0, len(roomBookings))
	for _, booking := range roomBookings {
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

	items := make([]any, 0, len(flightBookings)+len(roomBookings))
	for _, booking := range flightBookings {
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
		items = append(items, dto.FlightItem{
			Type:            "flight",
			FlightBookingID: booking.ID,
			Status:          booking.Status,
			SeatNumber:      seat.SeatNumber,
			CabinClass:      seat.CabinClass,
			Airline:         flight.Airline,
			FlightNumber:    flight.FlightNumber,
			Origin:          flight.Origin,
			Destination:     flight.Destination,
			DepartureTime:   flight.DepartureTime,
			ArrivalTime:     flight.ArrivalTime,
			PassengerName:   passenger.FullName,
			Price:           booking.PricePaid,
			Currency:        booking.Currency,
		})
	}
	for _, booking := range roomBookings {
		room, hasRoom := roomByID[booking.RoomID]
		if !hasRoom {
			continue
		}
		hotel, hasHotel := hotelByID[room.HotelID]
		if !hasHotel {
			continue
		}
		items = append(items, dto.HotelItem{
			Type:          "hotel",
			RoomBookingID: booking.ID,
			Status:        booking.Status,
			HotelName:     hotel.Name,
			RoomName:      room.Name,
			CheckIn:       booking.StartDate.Format(validation.DateLayout),
			CheckOut:      booking.EndDate.Format(validation.DateLayout),
			Guests:        booking.Guests,
			Rooms:         booking.Rooms,
			TotalPrice:    booking.TotalPrice,
			Currency:      booking.Currency,
		})
	}

	return &dto.OrderResponse{
		OrderID:     order.ID,
		Status:      order.Status,
		Currency:    order.Currency,
		TotalAmount: order.TotalAmount,
		ExpiresAt:   order.ExpiresAt,
		CreatedAt:   order.CreatedAt,
		Items:       items,
	}, nil
}

func (s *OrderService) CancelOrder(ctx context.Context, userID, orderID uuid.UUID) error {
	return s.txm.Do(ctx, func(tx *gorm.DB) error {
		repo := s.repo.WithTx(tx)
		order, err := repo.LockOrderForUser(ctx, orderID, userID)
		if err != nil {
			return err
		}
		if order.Status == models.OrderCancelled {
			return nil
		}
		if order.Status == models.OrderExpired {
			return conflictError("order_expired", "This order has expired.")
		}

		now := time.Now()
		bookingUpdates := map[string]any{
			"status":       models.BookingCancelled,
			"cancelled_at": now,
		}
		if err := repo.UpdateFlightBookingsByOrder(ctx, orderID, bookingUpdates); err != nil {
			return err
		}
		if err := repo.UpdateRoomBookingsByOrder(ctx, orderID, bookingUpdates); err != nil {
			return err
		}

		// A paid order is refunded together with the cancellation.
		paid, err := repo.FindPaidPaymentForOrder(ctx, orderID)
		if err == nil {
			if err := repo.UpdatePayment(ctx, paid.ID, map[string]any{
				"status":     models.PaymentRefunded,
				"updated_at": now,
			}); err != nil {
				return err
			}
			if err := recordEvent(ctx, repo, paid.ID, &paid.Status, models.PaymentRefunded, "order_cancel"); err != nil {
				return err
			}
		}

		return repo.UpdateOrder(ctx, orderID, map[string]any{
			"status":     models.OrderCancelled,
			"updated_at": now,
		})
	})
}
