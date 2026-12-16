package api

import (
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
)

func (a *App) listAirports(c *fiber.Ctx) error {
	var airports []models.Airport
	if err := a.db.Order("city").Find(&airports).Error; err != nil {
		return response.InternalServerError(c, "Could not load the airports.")
	}
	return response.OK(c, airports, "Airports loaded")
}

func (a *App) listFlights(c *fiber.Ctx) error {
	page, limit, offset := pagination(c)

	where := []string{"1 = 1"}
	args := []any{}
	if origin := strings.ToUpper(strings.TrimSpace(c.Query("origin"))); origin != "" {
		where = append(where, "f.origin = ?")
		args = append(args, origin)
	}
	if destination := strings.ToUpper(strings.TrimSpace(c.Query("destination"))); destination != "" {
		where = append(where, "f.destination = ?")
		args = append(args, destination)
	}
	if raw := c.Query("departure_date"); raw != "" {
		day, err := parseDate(raw)
		if err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "departure_date"},
			})
		}
		where = append(where, "f.departure_time >= ? AND f.departure_time < ?")
		args = append(args, day, day.Add(24*time.Hour))
	}
	if airline := strings.TrimSpace(c.Query("airline")); airline != "" {
		where = append(where, "f.airline ILIKE ?")
		args = append(args, "%"+airline+"%")
	}
	if raw := c.Query("max_price"); raw != "" {
		max, err := strconv.ParseFloat(raw, 64)
		if err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_number", Message: "max_price must be a number.", Field: "max_price"},
			})
		}
		where = append(where, "(SELECT MIN(price) FROM flight_seats s WHERE s.flight_id = f.flight_id) <= ?")
		args = append(args, max)
	}
	condition := strings.Join(where, " AND ")

	var total int64
	if err := a.db.Raw("SELECT count(*) FROM flights f WHERE "+condition, args...).Scan(&total).Error; err != nil {
		return response.InternalServerError(c, "Could not count the flights.")
	}

	orderBy := "f.departure_time ASC"
	switch c.Query("sort") {
	case "price_asc":
		orderBy = "price_from ASC"
	case "price_desc":
		orderBy = "price_from DESC"
	case "departure_desc":
		orderBy = "f.departure_time DESC"
	}

	rows := []flightRow{}
	query := flightSelect + " WHERE " + condition + " ORDER BY " + orderBy + " LIMIT ? OFFSET ?"
	if err := a.db.Raw(query, append(args, limit, offset)...).Scan(&rows).Error; err != nil {
		return response.InternalServerError(c, "Could not load the flights.")
	}
	return response.OKPage(c, rows, response.NewMeta(page, limit, int(total)), "Flights loaded")
}

func (a *App) getFlight(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The flight id is not a valid UUID.")
	}
	rows := []flightRow{}
	if err := a.db.Raw(flightSelect+" WHERE f.flight_id = ?", id).Scan(&rows).Error; err != nil {
		return response.InternalServerError(c, "Could not load the flight.")
	}
	if len(rows) == 0 {
		return response.NotFound(c, "Flight not found.")
	}
	return response.OK(c, rows[0], "Flight loaded")
}

func (a *App) listFlightSeats(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The flight id is not a valid UUID.")
	}
	rows := []seatRow{}
	err := a.db.Raw(`
		SELECT s.flight_seat_id, s.flight_id, s.seat_number, s.cabin_class, s.price, s.currency,
		       CASE WHEN fb.flight_booking_id IS NULL THEN 'available' ELSE 'occupied' END AS status
		FROM flight_seats s
		LEFT JOIN flight_bookings fb
		       ON fb.flight_seat_id = s.flight_seat_id AND `+activeBookings("fb")+`
		WHERE s.flight_id = ?
		ORDER BY s.seat_number`, id).Scan(&rows).Error
	if err != nil {
		return response.InternalServerError(c, "Could not load the seats.")
	}
	for i := range rows {
		rows[i].Row, rows[i].Column = splitSeat(rows[i].SeatNumber)
	}
	return response.OK(c, rows, "Seats loaded")
}

func (a *App) listHotels(c *fiber.Ctx) error {
	page, limit, offset := pagination(c)

	where := []string{"1 = 1"}
	args := []any{}
	if city := strings.TrimSpace(c.Query("city")); city != "" {
		where = append(where, "h.city ILIKE ?")
		args = append(args, "%"+city+"%")
	}
	if country := strings.TrimSpace(c.Query("country")); country != "" {
		where = append(where, "h.country ILIKE ?")
		args = append(args, "%"+country+"%")
	}
	if raw := c.Query("min_stars"); raw != "" {
		if stars, err := strconv.Atoi(raw); err == nil {
			where = append(where, "h.star_rating >= ?")
			args = append(args, stars)
		}
	}
	if raw := c.Query("max_price"); raw != "" {
		if max, err := strconv.ParseFloat(raw, 64); err == nil {
			where = append(where, "(SELECT MIN(price_per_night) FROM rooms r WHERE r.hotel_id = h.hotel_id) <= ?")
			args = append(args, max)
		}
	}
	condition := strings.Join(where, " AND ")

	var total int64
	if err := a.db.Raw("SELECT count(*) FROM hotels h WHERE "+condition, args...).Scan(&total).Error; err != nil {
		return response.InternalServerError(c, "Could not count the hotels.")
	}

	orderBy := "h.name ASC"
	switch c.Query("sort") {
	case "price_asc":
		orderBy = "price_from ASC"
	case "price_desc":
		orderBy = "price_from DESC"
	case "rating_desc":
		orderBy = "h.review_score DESC"
	}

	rows := []hotelRow{}
	query := hotelSelect + " WHERE " + condition + " ORDER BY " + orderBy + " LIMIT ? OFFSET ?"
	if err := a.db.Raw(query, append(args, limit, offset)...).Scan(&rows).Error; err != nil {
		return response.InternalServerError(c, "Could not load the hotels.")
	}
	return response.OKPage(c, rows, response.NewMeta(page, limit, int(total)), "Hotels loaded")
}

func (a *App) getHotel(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The hotel id is not a valid UUID.")
	}
	rows := []hotelRow{}
	if err := a.db.Raw(hotelSelect+" WHERE h.hotel_id = ?", id).Scan(&rows).Error; err != nil {
		return response.InternalServerError(c, "Could not load the hotel.")
	}
	if len(rows) == 0 {
		return response.NotFound(c, "Hotel not found.")
	}

	rooms := []roomAvailability{}
	_ = a.db.Raw(`
		SELECT r.room_id, r.hotel_id, r.name, r.room_type, r.capacity,
		       r.price_per_night, r.total_rooms, r.currency, r.total_rooms AS available
		FROM rooms r WHERE r.hotel_id = ? ORDER BY r.price_per_night`, id).Scan(&rooms).Error

	return response.OK(c, fiber.Map{"hotel": rows[0], "rooms": rooms}, "Hotel loaded")
}

func (a *App) listHotelRooms(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The hotel id is not a valid UUID.")
	}

	checkIn := time.Now().Truncate(24 * time.Hour)
	checkOut := checkIn.AddDate(0, 0, 1)
	if raw := c.Query("check_in"); raw != "" {
		parsed, err := parseDate(raw)
		if err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "check_in"},
			})
		}
		checkIn = parsed
	}
	if raw := c.Query("check_out"); raw != "" {
		parsed, err := parseDate(raw)
		if err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "check_out"},
			})
		}
		checkOut = parsed
	}
	if !checkOut.After(checkIn) {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_range", Message: "The check-out date must be after the check-in date.", Field: "check_out"},
		})
	}

	guests := 1
	if raw := c.Query("guests"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 {
			guests = n
		}
	}

	rooms := []roomAvailability{}
	err := a.db.Raw(`
		SELECT r.room_id, r.hotel_id, r.name, r.room_type, r.capacity,
		       r.price_per_night, r.total_rooms, r.currency,
		       r.total_rooms - COALESCE((
		         SELECT SUM(rb.rooms) FROM room_bookings rb
		         WHERE rb.room_id = r.room_id
		           AND `+activeBookings("rb")+`
		           AND rb.start_date < ? AND rb.end_date > ?
		       ), 0) AS available
		FROM rooms r
		WHERE r.hotel_id = ? AND r.capacity >= ?
		ORDER BY r.price_per_night`, checkOut, checkIn, id, guests).Scan(&rooms).Error
	if err != nil {
		return response.InternalServerError(c, "Could not load the rooms.")
	}
	return response.OK(c, rooms, "Rooms loaded")
}
