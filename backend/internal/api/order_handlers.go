package api

import (
	"errors"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/travelista/backend/internal/idempotency"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
)

func (a *App) createOrder(c *fiber.Ctx) error {
	user := a.currentUser(c)
	key := idempotencyKey(c)
	if key == "" {
		return response.BadRequest(c, "An Idempotency-Key header is required for this operation.")
	}

	var req createOrderRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	if len(req.Items) == 0 {
		return response.ValidationError(c, []response.APIError{
			{Code: "empty_order", Message: "Add at least one flight or hotel to the order.", Field: "items"},
		})
	}

	outcome, err := idempotency.Run(c.Context(), a.txm, user.ID, key, "create_order",
		idempotency.Hash(c.Body()), func(tx *gorm.DB) (*response.Body, error) {
			order, buildErr := a.buildOrder(tx, user.ID, req)
			if buildErr != nil {
				return nil, buildErr
			}
			return &response.Body{
				IsSuccess:  true,
				StatusCode: fiber.StatusCreated,
				Data:       order,
				Message:    "Order created",
			}, nil
		})
	if err != nil {
		return a.idempotencyError(c, err)
	}
	return response.SendRaw(c, outcome.Status, outcome.Body)
}

func (a *App) listOrders(c *fiber.Ctx) error {
	user := a.currentUser(c)
	page, limit, offset := pagination(c)

	var total int64
	if err := a.db.Model(&models.Order{}).Where("user_id = ?", user.ID).Count(&total).Error; err != nil {
		return response.InternalServerError(c, "Could not count the orders.")
	}
	var orders []models.Order
	if err := a.db.Where("user_id = ?", user.ID).Order("created_at DESC").
		Limit(limit).Offset(offset).Find(&orders).Error; err != nil {
		return response.InternalServerError(c, "Could not load the orders.")
	}

	out := make([]orderResponse, 0, len(orders))
	for _, o := range orders {
		detail, err := a.orderDetail(a.db, o.ID, user.ID)
		if err != nil {
			continue
		}
		out = append(out, *detail)
	}
	return response.OKPage(c, out, response.NewMeta(page, limit, int(total)), "Orders loaded")
}

func (a *App) getOrder(c *fiber.Ctx) error {
	user := a.currentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The order id is not a valid UUID.")
	}
	detail, err := a.orderDetail(a.db, id, user.ID)
	if err != nil {
		return response.NotFound(c, "Order not found.")
	}
	return response.OK(c, detail, "Order loaded")
}

func (a *App) orderDetail(db *gorm.DB, orderID, userID uuid.UUID) (*orderResponse, error) {
	var order models.Order
	if err := db.Where("order_id = ? AND user_id = ?", orderID, userID).First(&order).Error; err != nil {
		return nil, err
	}

	flights := []flightItem{}
	err := db.Raw(`
		SELECT 'flight' AS type, fb.flight_booking_id, fb.status, s.seat_number, s.cabin_class,
		       f.airline, f.flight_number, f.origin, f.destination, f.departure_time, f.arrival_time,
		       p.full_name AS passenger_name, fb.price_paid AS price, fb.currency
		FROM flight_bookings fb
		JOIN flight_seats s ON s.flight_seat_id = fb.flight_seat_id
		JOIN flights f ON f.flight_id = s.flight_id
		JOIN passengers p ON p.passenger_id = fb.passenger_id
		WHERE fb.order_id = ?`, orderID).Scan(&flights).Error
	if err != nil {
		return nil, err
	}

	stays := []hotelItem{}
	err = db.Raw(`
		SELECT 'hotel' AS type, rb.room_booking_id, rb.status, h.name AS hotel_name, r.name AS room_name,
		       rb.start_date::string AS check_in, rb.end_date::string AS check_out,
		       rb.guests, rb.rooms, rb.total_price, rb.currency
		FROM room_bookings rb
		JOIN rooms r ON r.room_id = rb.room_id
		JOIN hotels h ON h.hotel_id = r.hotel_id
		WHERE rb.order_id = ?`, orderID).Scan(&stays).Error
	if err != nil {
		return nil, err
	}

	items := make([]any, 0, len(flights)+len(stays))
	for i := range flights {
		items = append(items, flights[i])
	}
	for i := range stays {
		items = append(items, stays[i])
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

func (a *App) cancelOrder(c *fiber.Ctx) error {
	user := a.currentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The order id is not a valid UUID.")
	}

	err := a.txm.Do(c.Context(), func(tx *gorm.DB) error {
		var order models.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("order_id = ? AND user_id = ?", id, user.ID).First(&order).Error; err != nil {
			return err
		}
		if order.Status == models.OrderCancelled {
			return nil
		}
		if order.Status == models.OrderExpired {
			return &apiError{status: fiber.StatusConflict, code: "order_expired", message: "This order has expired."}
		}

		now := time.Now()
		if err := tx.Model(&models.FlightBooking{}).Where("order_id = ?", id).
			Updates(map[string]any{"status": models.BookingCancelled, "cancelled_at": now}).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.RoomBooking{}).Where("order_id = ?", id).
			Updates(map[string]any{"status": models.BookingCancelled, "cancelled_at": now}).Error; err != nil {
			return err
		}

		// A paid order is refunded together with the cancellation.
		var paid models.Payment
		if err := tx.Where("order_id = ? AND status = ?", id, models.PaymentPaid).First(&paid).Error; err == nil {
			if err := tx.Model(&models.Payment{}).Where("payment_id = ?", paid.ID).
				Updates(map[string]any{"status": models.PaymentRefunded, "updated_at": now}).Error; err != nil {
				return err
			}
			if err := recordEvent(tx, paid.ID, &paid.Status, models.PaymentRefunded, "order_cancel"); err != nil {
				return err
			}
		}

		return tx.Model(&models.Order{}).Where("order_id = ?", id).
			Updates(map[string]any{"status": models.OrderCancelled, "updated_at": now}).Error
	})
	if err != nil {
		var ae *apiError
		if errors.As(err, &ae) {
			return response.Fail(c, ae.status, ae.code, ae.message)
		}
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return response.NotFound(c, "Order not found.")
		}
		return response.InternalServerError(c, "Could not cancel the order.")
	}
	return response.OK(c, nil, "Order cancelled")
}
