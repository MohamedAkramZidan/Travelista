package handlers

import (
	"strings"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/middleware"
	"github.com/travelista/backend/internal/response"
)

func (h *Handlers) ListBookings(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	page, limit, _ := pagination(c)
	tab := strings.ToLower(strings.TrimSpace(c.Query("tab")))

	bookings, total, err := h.booking.ListBookings(c.Context(), user.ID, tab, page, limit)
	if err != nil {
		return writeError(c, err, "Could not load the bookings.")
	}
	return response.OKPage(c, bookings, response.NewMeta(page, limit, total), "Bookings loaded")
}

func (h *Handlers) GetBooking(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The booking id is not a valid UUID.")
	}
	booking, err := h.booking.GetBooking(c.Context(), user.ID, id)
	if err != nil {
		return writeError(c, err, "Could not load the booking.")
	}
	return response.OK(c, booking, "Booking loaded")
}

func (h *Handlers) CancelBooking(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The booking id is not a valid UUID.")
	}
	if err := h.booking.CancelBooking(c.Context(), user.ID, id); err != nil {
		return writeError(c, err, "Could not cancel the booking.")
	}
	return response.OK(c, nil, "Booking cancelled")
}
