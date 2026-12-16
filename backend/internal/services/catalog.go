package services

import (
	"context"
	"errors"
	"sort"
	"strconv"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/repositories"
)

type CatalogService struct {
	repo *repositories.Repository
}

func NewCatalogService(repo *repositories.Repository) *CatalogService {
	return &CatalogService{repo: repo}
}

type FlightQuery struct {
	Origin        string
	Destination   string
	Airline       string
	DepartureDate *time.Time
	MaxPrice      *float64
	Sort          string
	Page          int
	Limit         int
}

type HotelQuery struct {
	City     string
	Country  string
	MinStars *int
	MaxPrice *float64
	Sort     string
	Page     int
	Limit    int
}

func (s *CatalogService) ListAirports(ctx context.Context) ([]models.Airport, error) {
	airports, err := s.repo.ListAirports(ctx)
	if err != nil {
		return nil, internalError("Could not load the airports.")
	}
	return airports, nil
}

type flightEntry struct {
	flight         models.Flight
	priceFrom      float64
	currency       string
	seatCount      int
	hasSeats       bool
	seatsAvailable int
}

func (s *CatalogService) ListFlights(ctx context.Context, query FlightQuery) ([]dto.FlightRow, int, error) {
	filter := repositories.FlightFilter{
		Origin:      query.Origin,
		Destination: query.Destination,
		Airline:     query.Airline,
	}
	if query.DepartureDate != nil {
		from := *query.DepartureDate
		to := from.Add(24 * time.Hour)
		filter.DepartureFrom = &from
		filter.DepartureTo = &to
	}
	flights, err := s.repo.ListFlights(ctx, filter)
	if err != nil {
		return nil, 0, internalError("Could not load the flights.")
	}

	entries, err := s.flightEntries(ctx, flights)
	if err != nil {
		return nil, 0, internalError("Could not load the flights.")
	}
	if query.MaxPrice != nil {
		filtered := entries[:0]
		for _, entry := range entries {
			if entry.hasSeats && entry.priceFrom <= *query.MaxPrice {
				filtered = append(filtered, entry)
			}
		}
		entries = filtered
	}
	s.sortFlights(entries, query.Sort)

	total := len(entries)
	entries = paginate(entries, query.Page, query.Limit)
	rows, err := s.toFlightRows(ctx, entries)
	if err != nil {
		return nil, 0, internalError("Could not load the flights.")
	}
	return rows, total, nil
}

func (s *CatalogService) GetFlight(ctx context.Context, flightID uuid.UUID) (*dto.FlightRow, error) {
	flight, err := s.repo.GetFlight(ctx, flightID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, notFoundError("not_found", "Flight not found.")
		}
		return nil, internalError("Could not load the flight.")
	}
	entries, err := s.flightEntries(ctx, []models.Flight{*flight})
	if err != nil {
		return nil, internalError("Could not load the flight.")
	}
	rows, err := s.toFlightRows(ctx, entries)
	if err != nil {
		return nil, internalError("Could not load the flight.")
	}
	if len(rows) == 0 {
		return nil, notFoundError("not_found", "Flight not found.")
	}
	return &rows[0], nil
}

func (s *CatalogService) flightEntries(ctx context.Context, flights []models.Flight) ([]flightEntry, error) {
	if len(flights) == 0 {
		return []flightEntry{}, nil
	}
	flightIDs := make([]uuid.UUID, 0, len(flights))
	for _, flight := range flights {
		flightIDs = append(flightIDs, flight.ID)
	}
	seats, err := s.repo.ListSeatsByFlights(ctx, flightIDs)
	if err != nil {
		return nil, err
	}

	type stats struct {
		priceFrom float64
		currency  string
		seatCount int
		hasSeats  bool
	}
	byFlight := make(map[uuid.UUID]*stats, len(flights))
	seatFlight := make(map[uuid.UUID]uuid.UUID, len(seats))
	seatIDs := make([]uuid.UUID, 0, len(seats))
	for _, seat := range seats {
		seatFlight[seat.ID] = seat.FlightID
		seatIDs = append(seatIDs, seat.ID)
		entry := byFlight[seat.FlightID]
		if entry == nil {
			entry = &stats{}
			byFlight[seat.FlightID] = entry
		}
		if !entry.hasSeats || seat.Price < entry.priceFrom {
			entry.priceFrom = seat.Price
		}
		if !entry.hasSeats || seat.Currency < entry.currency {
			entry.currency = seat.Currency
		}
		entry.hasSeats = true
		entry.seatCount++
	}

	activeByFlight := make(map[uuid.UUID]int)
	if len(seatIDs) > 0 {
		active, err := s.repo.ListActiveFlightBookingsBySeats(ctx, seatIDs, time.Now())
		if err != nil {
			return nil, err
		}
		for _, booking := range active {
			if flightID, ok := seatFlight[booking.FlightSeatID]; ok {
				activeByFlight[flightID]++
			}
		}
	}

	entries := make([]flightEntry, 0, len(flights))
	for _, flight := range flights {
		entry := stats{}
		if found := byFlight[flight.ID]; found != nil {
			entry = *found
		}
		currency := entry.currency
		if currency == "" {
			currency = "USD"
		}
		entries = append(entries, flightEntry{
			flight:         flight,
			priceFrom:      entry.priceFrom,
			currency:       currency,
			seatCount:      entry.seatCount,
			hasSeats:       entry.hasSeats,
			seatsAvailable: entry.seatCount - activeByFlight[flight.ID],
		})
	}
	return entries, nil
}

func (s *CatalogService) sortFlights(entries []flightEntry, sortBy string) {
	sort.SliceStable(entries, func(i, j int) bool {
		switch sortBy {
		case "price_asc":
			return entries[i].priceFrom < entries[j].priceFrom
		case "price_desc":
			return entries[i].priceFrom > entries[j].priceFrom
		case "departure_desc":
			return entries[i].flight.DepartureTime.After(entries[j].flight.DepartureTime)
		default:
			return entries[i].flight.DepartureTime.Before(entries[j].flight.DepartureTime)
		}
	})
}

func (s *CatalogService) toFlightRows(ctx context.Context, entries []flightEntry) ([]dto.FlightRow, error) {
	if len(entries) == 0 {
		return []dto.FlightRow{}, nil
	}
	codeSet := make(map[string]struct{}, len(entries)*2)
	codes := make([]string, 0, len(entries)*2)
	for _, entry := range entries {
		for _, code := range []string{entry.flight.Origin, entry.flight.Destination} {
			if _, ok := codeSet[code]; !ok {
				codeSet[code] = struct{}{}
				codes = append(codes, code)
			}
		}
	}
	airports, err := s.repo.FindAirportsByCodes(ctx, codes)
	if err != nil {
		return nil, err
	}
	byCode := make(map[string]models.Airport, len(airports))
	for _, airport := range airports {
		byCode[airport.IATACode] = airport
	}

	rows := make([]dto.FlightRow, 0, len(entries))
	for _, entry := range entries {
		flight := entry.flight
		origin := byCode[flight.Origin]
		destination := byCode[flight.Destination]
		rows = append(rows, dto.FlightRow{
			FlightID:        flight.ID.String(),
			Airline:         flight.Airline,
			FlightNumber:    flight.FlightNumber,
			TotalSeats:      flight.TotalSeats,
			Origin:          flight.Origin,
			OriginCity:      origin.City,
			OriginName:      origin.Name,
			Destination:     flight.Destination,
			DestinationCity: destination.City,
			DestinationName: destination.Name,
			DepartureTime:   flight.DepartureTime,
			ArrivalTime:     flight.ArrivalTime,
			Aircraft:        flight.Aircraft,
			Stops:           flight.Stops,
			PriceFrom:       entry.priceFrom,
			Currency:        entry.currency,
			SeatsAvailable:  entry.seatsAvailable,
		})
	}
	return rows, nil
}

func (s *CatalogService) ListFlightSeats(ctx context.Context, flightID uuid.UUID) ([]dto.SeatRow, error) {
	seats, err := s.repo.ListSeatsByFlights(ctx, []uuid.UUID{flightID})
	if err != nil {
		return nil, internalError("Could not load the seats.")
	}
	seatIDs := make([]uuid.UUID, 0, len(seats))
	for _, seat := range seats {
		seatIDs = append(seatIDs, seat.ID)
	}
	active, err := s.repo.ListActiveFlightBookingsBySeats(ctx, seatIDs, time.Now())
	if err != nil {
		return nil, internalError("Could not load the seats.")
	}
	occupied := make(map[uuid.UUID]bool, len(active))
	for _, booking := range active {
		occupied[booking.FlightSeatID] = true
	}

	rows := make([]dto.SeatRow, 0, len(seats))
	for _, seat := range seats {
		status := "available"
		if occupied[seat.ID] {
			status = "occupied"
		}
		row, column := splitSeat(seat.SeatNumber)
		rows = append(rows, dto.SeatRow{
			FlightSeat: seat,
			Status:     status,
			Row:        row,
			Column:     column,
		})
	}
	return rows, nil
}

type hotelEntry struct {
	hotel     models.Hotel
	priceFrom float64
	currency  string
	roomTypes int
	hasRooms  bool
}

func (s *CatalogService) ListHotels(ctx context.Context, query HotelQuery) ([]dto.HotelRow, int, error) {
	filter := repositories.HotelFilter{
		City:     query.City,
		Country:  query.Country,
		MinStars: query.MinStars,
	}
	hotels, err := s.repo.ListHotels(ctx, filter)
	if err != nil {
		return nil, 0, internalError("Could not load the hotels.")
	}
	entries, err := s.hotelEntries(ctx, hotels)
	if err != nil {
		return nil, 0, internalError("Could not load the hotels.")
	}
	if query.MaxPrice != nil {
		filtered := entries[:0]
		for _, entry := range entries {
			if entry.hasRooms && entry.priceFrom <= *query.MaxPrice {
				filtered = append(filtered, entry)
			}
		}
		entries = filtered
	}
	s.sortHotels(entries, query.Sort)

	total := len(entries)
	entries = paginate(entries, query.Page, query.Limit)
	rows := make([]dto.HotelRow, 0, len(entries))
	for _, entry := range entries {
		rows = append(rows, toHotelRow(entry))
	}
	return rows, total, nil
}

func (s *CatalogService) GetHotel(ctx context.Context, hotelID uuid.UUID) (*dto.HotelDetailResponse, error) {
	hotel, err := s.repo.GetHotel(ctx, hotelID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, notFoundError("not_found", "Hotel not found.")
		}
		return nil, internalError("Could not load the hotel.")
	}
	rooms, err := s.repo.ListRoomsByHotel(ctx, hotelID, 0)
	if err != nil {
		return nil, internalError("Could not load the hotel.")
	}
	entries := s.hotelEntriesWithRooms([]models.Hotel{*hotel}, map[uuid.UUID][]models.Room{hotel.ID: rooms})
	availability := make([]dto.RoomAvailability, 0, len(rooms))
	for _, room := range rooms {
		availability = append(availability, dto.RoomAvailability{Room: room, Available: room.TotalRooms})
	}
	return &dto.HotelDetailResponse{
		Hotel: toHotelRow(entries[0]),
		Rooms: availability,
	}, nil
}

func (s *CatalogService) hotelEntries(ctx context.Context, hotels []models.Hotel) ([]hotelEntry, error) {
	if len(hotels) == 0 {
		return []hotelEntry{}, nil
	}
	hotelIDs := make([]uuid.UUID, 0, len(hotels))
	for _, hotel := range hotels {
		hotelIDs = append(hotelIDs, hotel.ID)
	}
	rooms, err := s.repo.ListRoomsByHotels(ctx, hotelIDs)
	if err != nil {
		return nil, err
	}
	byHotel := make(map[uuid.UUID][]models.Room, len(hotels))
	for _, room := range rooms {
		byHotel[room.HotelID] = append(byHotel[room.HotelID], room)
	}
	return s.hotelEntriesWithRooms(hotels, byHotel), nil
}

func (s *CatalogService) hotelEntriesWithRooms(
	hotels []models.Hotel,
	roomsByHotel map[uuid.UUID][]models.Room,
) []hotelEntry {
	entries := make([]hotelEntry, 0, len(hotels))
	for _, hotel := range hotels {
		rooms := roomsByHotel[hotel.ID]
		entry := hotelEntry{hotel: hotel, currency: "USD", roomTypes: len(rooms), hasRooms: len(rooms) > 0}
		for i, room := range rooms {
			if i == 0 || room.PricePerNight < entry.priceFrom {
				entry.priceFrom = room.PricePerNight
			}
		}
		for i, room := range rooms {
			if i == 0 || room.Currency < entry.currency {
				entry.currency = room.Currency
			}
		}
		if len(rooms) == 0 {
			entry.currency = "USD"
		}
		entries = append(entries, entry)
	}
	return entries
}

func (s *CatalogService) sortHotels(entries []hotelEntry, sortBy string) {
	sort.SliceStable(entries, func(i, j int) bool {
		switch sortBy {
		case "price_asc":
			return entries[i].priceFrom < entries[j].priceFrom
		case "price_desc":
			return entries[i].priceFrom > entries[j].priceFrom
		case "rating_desc":
			left, right := entries[i].hotel.ReviewScore, entries[j].hotel.ReviewScore
			if left == nil || right == nil {
				if left == nil && right == nil {
					return false
				}
				return left == nil
			}
			return *left > *right
		default:
			return entries[i].hotel.Name < entries[j].hotel.Name
		}
	})
}

func toHotelRow(entry hotelEntry) dto.HotelRow {
	return dto.HotelRow{
		Hotel:     entry.hotel,
		PriceFrom: entry.priceFrom,
		Currency:  entry.currency,
		RoomTypes: entry.roomTypes,
	}
}

func (s *CatalogService) ListHotelRooms(
	ctx context.Context,
	hotelID uuid.UUID,
	checkIn, checkOut time.Time,
	guests int,
) ([]dto.RoomAvailability, error) {
	rooms, err := s.repo.ListRoomsByHotel(ctx, hotelID, guests)
	if err != nil {
		return nil, internalError("Could not load the rooms.")
	}
	roomIDs := make([]uuid.UUID, 0, len(rooms))
	for _, room := range rooms {
		roomIDs = append(roomIDs, room.ID)
	}
	bookings, err := s.repo.ListActiveRoomBookingsByRoomsAndDates(ctx, roomIDs, checkIn, checkOut, time.Now())
	if err != nil {
		return nil, internalError("Could not load the rooms.")
	}
	booked := make(map[uuid.UUID]int, len(roomIDs))
	for _, booking := range bookings {
		booked[booking.RoomID] += booking.Rooms
	}

	out := make([]dto.RoomAvailability, 0, len(rooms))
	for _, room := range rooms {
		out = append(out, dto.RoomAvailability{
			Room:      room,
			Available: room.TotalRooms - booked[room.ID],
		})
	}
	return out, nil
}

func paginate[T any](items []T, page, limit int) []T {
	total := len(items)
	start := (page - 1) * limit
	if start < 0 {
		start = 0
	}
	if start > total {
		start = total
	}
	end := start + limit
	if end > total {
		end = total
	}
	return items[start:end]
}

// splitSeat turns "12C" into row 12, column "C".
func splitSeat(number string) (int, string) {
	digits := 0
	for digits < len(number) && number[digits] >= '0' && number[digits] <= '9' {
		digits++
	}
	row, _ := strconv.Atoi(number[:digits])
	return row, number[digits:]
}
