package handlers

import (
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/services"
	"github.com/travelista/backend/internal/validation"
)

func (h *Handlers) ListAirports(c *fiber.Ctx) error {
	airports, err := h.catalog.ListAirports(c.Context())
	if err != nil {
		return writeError(c, err, "Could not load the airports.")
	}
	return response.OK(c, airports, "Airports loaded")
}

func (h *Handlers) ListFlights(c *fiber.Ctx) error {
	page, limit, _ := pagination(c)
	query := services.FlightQuery{
		Origin:      strings.ToUpper(strings.TrimSpace(c.Query("origin"))),
		Destination: strings.ToUpper(strings.TrimSpace(c.Query("destination"))),
		Airline:     strings.TrimSpace(c.Query("airline")),
		Sort:        c.Query("sort"),
		Page:        page,
		Limit:       limit,
	}
	if raw := c.Query("departure_date"); raw != "" {
		day, err := validation.ParseDate(raw)
		if err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "departure_date"},
			})
		}
		query.DepartureDate = &day
	}
	if raw := c.Query("max_price"); raw != "" {
		max, err := strconv.ParseFloat(raw, 64)
		if err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_number", Message: "max_price must be a number.", Field: "max_price"},
			})
		}
		query.MaxPrice = &max
	}

	rows, total, err := h.catalog.ListFlights(c.Context(), query)
	if err != nil {
		return writeError(c, err, "Could not load the flights.")
	}
	return response.OKPage(c, rows, response.NewMeta(page, limit, total), "Flights loaded")
}

func (h *Handlers) GetFlight(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The flight id is not a valid UUID.")
	}
	flight, err := h.catalog.GetFlight(c.Context(), id)
	if err != nil {
		return writeError(c, err, "Could not load the flight.")
	}
	return response.OK(c, flight, "Flight loaded")
}

func (h *Handlers) ListFlightSeats(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The flight id is not a valid UUID.")
	}
	rows, err := h.catalog.ListFlightSeats(c.Context(), id)
	if err != nil {
		return writeError(c, err, "Could not load the seats.")
	}
	return response.OK(c, rows, "Seats loaded")
}

func (h *Handlers) ListHotels(c *fiber.Ctx) error {
	page, limit, _ := pagination(c)
	query := services.HotelQuery{
		City:    strings.TrimSpace(c.Query("city")),
		Country: strings.TrimSpace(c.Query("country")),
		Sort:    c.Query("sort"),
		Page:    page,
		Limit:   limit,
	}
	if raw := c.Query("min_stars"); raw != "" {
		if stars, err := strconv.Atoi(raw); err == nil {
			query.MinStars = &stars
		}
	}
	if raw := c.Query("max_price"); raw != "" {
		if max, err := strconv.ParseFloat(raw, 64); err == nil {
			query.MaxPrice = &max
		}
	}

	rows, total, err := h.catalog.ListHotels(c.Context(), query)
	if err != nil {
		return writeError(c, err, "Could not load the hotels.")
	}
	return response.OKPage(c, rows, response.NewMeta(page, limit, total), "Hotels loaded")
}

func (h *Handlers) GetHotel(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The hotel id is not a valid UUID.")
	}
	hotel, err := h.catalog.GetHotel(c.Context(), id)
	if err != nil {
		return writeError(c, err, "Could not load the hotel.")
	}
	return response.OK(c, hotel, "Hotel loaded")
}

func (h *Handlers) ListHotelRooms(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The hotel id is not a valid UUID.")
	}

	checkIn := time.Now().Truncate(24 * time.Hour)
	checkOut := checkIn.AddDate(0, 0, 1)
	if raw := c.Query("check_in"); raw != "" {
		parsed, err := validation.ParseDate(raw)
		if err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "check_in"},
			})
		}
		checkIn = parsed
	}
	if raw := c.Query("check_out"); raw != "" {
		parsed, err := validation.ParseDate(raw)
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

	rooms, err := h.catalog.ListHotelRooms(c.Context(), id, checkIn, checkOut, guests)
	if err != nil {
		return writeError(c, err, "Could not load the rooms.")
	}
	return response.OK(c, rooms, "Rooms loaded")
}
