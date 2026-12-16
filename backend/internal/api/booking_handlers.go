package api

import (
	"errors"
	"sort"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
)

func (a *App) listBookings(c *fiber.Ctx) error {
	user := a.currentUser(c)
	page, limit, _ := pagination(c)
	tab := strings.ToLower(strings.TrimSpace(c.Query("tab")))

	bookings := make([]bookingResponse, 0, 16)

	flights, err := a.loadFlightBookings(user.ID)
	if err != nil {
		return response.InternalServerError(c, "Could not load the flight bookings.")
	}
	bookings = append(bookings, flights...)

	stays, err := a.loadStayBookings(user.ID)
	if err != nil {
		return response.InternalServerError(c, "Could not load the hotel bookings.")
	}
	bookings = append(bookings, stays...)

	if tab != "" {
		filtered := bookings[:0]
		for _, b := range bookings {
			if b.Tab == tab {
				filtered = append(filtered, b)
			}
		}
		bookings = filtered
	}
	sort.Slice(bookings, func(i, j int) bool { return bookings[i].BookedOn.After(bookings[j].BookedOn) })

	total := len(bookings)
	start := (page - 1) * limit
	if start > total {
		start = total
	}
	end := start + limit
	if end > total {
		end = total
	}
	return response.OKPage(c, bookings[start:end], response.NewMeta(page, limit, total), "Bookings loaded")
}

func (a *App) getBooking(c *fiber.Ctx) error {
	user := a.currentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The booking id is not a valid UUID.")
	}
	var flight struct {
		ID        uuid.UUID
		Status    string
		CreatedAt time.Time
		PricePaid float64
		Currency  string
	}
	if err := a.db.Raw(`
		SELECT fb.flight_booking_id AS id, fb.status, fb.created_at, fb.price_paid, fb.currency
		FROM flight_bookings fb JOIN orders o ON o.order_id = fb.order_id
		WHERE fb.flight_booking_id = ? AND o.user_id = ?`, id, user.ID).Scan(&flight).Error; err == nil && flight.ID != uuid.Nil {
		return response.OK(c, fiber.Map{
			"id": flight.ID, "category": "flight", "status": flight.Status,
			"reference": reference("TRV", flight.ID), "booked_on": flight.CreatedAt,
			"total_paid": flight.PricePaid, "currency": flight.Currency,
		}, "Booking loaded")
	}

	var stay struct {
		ID         uuid.UUID
		Status     string
		CreatedAt  time.Time
		TotalPrice float64
		Currency   string
	}
	if err := a.db.Raw(`
		SELECT rb.room_booking_id AS id, rb.status, rb.created_at, rb.total_price, rb.currency
		FROM room_bookings rb JOIN orders o ON o.order_id = rb.order_id
		WHERE rb.room_booking_id = ? AND o.user_id = ?`, id, user.ID).Scan(&stay).Error; err == nil && stay.ID != uuid.Nil {
		return response.OK(c, fiber.Map{
			"id": stay.ID, "category": "hotel", "status": stay.Status,
			"reference": reference("HTL", stay.ID), "booked_on": stay.CreatedAt,
			"total_paid": stay.TotalPrice, "currency": stay.Currency,
		}, "Booking loaded")
	}
	return response.NotFound(c, "Booking not found.")
}

func (a *App) cancelBooking(c *fiber.Ctx) error {
	user := a.currentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The booking id is not a valid UUID.")
	}

	err := a.txm.Do(c.Context(), func(tx *gorm.DB) error {
		now := time.Now()

		var flight models.FlightBooking
		flightErr := tx.Clauses(lockForUpdate()).
			Where("flight_booking_id = ?", id).First(&flight).Error
		if flightErr == nil {
			var order models.Order
			if err := tx.Where("order_id = ? AND user_id = ?", flight.OrderID, user.ID).First(&order).Error; err != nil {
				return &apiError{status: fiber.StatusNotFound, code: "booking_not_found", message: "Booking not found."}
			}
			if flight.Status == models.BookingCancelled {
				return nil
			}
			if err := tx.Model(&models.FlightBooking{}).Where("flight_booking_id = ?", id).
				Updates(map[string]any{"status": models.BookingCancelled, "cancelled_at": now}).Error; err != nil {
				return err
			}
			return a.closeOrderIfEmpty(tx, order, now)
		}
		if !errors.Is(flightErr, gorm.ErrRecordNotFound) {
			return flightErr
		}

		var stay models.RoomBooking
		if err := tx.Clauses(lockForUpdate()).Where("room_booking_id = ?", id).First(&stay).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return &apiError{status: fiber.StatusNotFound, code: "booking_not_found", message: "Booking not found."}
			}
			return err
		}
		var order models.Order
		if err := tx.Where("order_id = ? AND user_id = ?", stay.OrderID, user.ID).First(&order).Error; err != nil {
			return &apiError{status: fiber.StatusNotFound, code: "booking_not_found", message: "Booking not found."}
		}
		if stay.Status == models.BookingCancelled {
			return nil
		}
		if err := tx.Model(&models.RoomBooking{}).Where("room_booking_id = ?", id).
			Updates(map[string]any{"status": models.BookingCancelled, "cancelled_at": now}).Error; err != nil {
			return err
		}
		return a.closeOrderIfEmpty(tx, order, now)
	})
	if err != nil {
		var ae *apiError
		if errors.As(err, &ae) {
			return response.Fail(c, ae.status, ae.code, ae.message)
		}
		return response.InternalServerError(c, "Could not cancel the booking.")
	}
	return response.OK(c, nil, "Booking cancelled")
}

// closeOrderIfEmpty cancels the order (and refunds a paid payment) once every
// booking in it is cancelled.
func (a *App) closeOrderIfEmpty(tx *gorm.DB, order models.Order, now time.Time) error {
	var active int64
	if err := tx.Model(&models.FlightBooking{}).
		Where("order_id = ? AND status IN ?", order.ID, []string{models.BookingHeld, models.BookingConfirmed}).
		Count(&active).Error; err != nil {
		return err
	}
	if active > 0 {
		return nil
	}
	if err := tx.Model(&models.RoomBooking{}).
		Where("order_id = ? AND status IN ?", order.ID, []string{models.BookingHeld, models.BookingConfirmed}).
		Count(&active).Error; err != nil {
		return err
	}
	if active > 0 {
		return nil
	}

	if err := tx.Model(&models.Order{}).Where("order_id = ?", order.ID).
		Updates(map[string]any{"status": models.OrderCancelled, "updated_at": now}).Error; err != nil {
		return err
	}

	var paid models.Payment
	if err := tx.Where("order_id = ? AND status = ?", order.ID, models.PaymentPaid).First(&paid).Error; err == nil {
		if err := tx.Model(&models.Payment{}).Where("payment_id = ?", paid.ID).
			Updates(map[string]any{"status": models.PaymentRefunded, "updated_at": now}).Error; err != nil {
			return err
		}
		return recordEvent(tx, paid.ID, &paid.Status, models.PaymentRefunded, "booking_cancel")
	}
	return nil
}

func lockForUpdate() clause.Locking {
	return clause.Locking{Strength: "UPDATE"}
}
