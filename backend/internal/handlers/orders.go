package handlers

import (
	"errors"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/middleware"
	"github.com/travelista/backend/internal/response"
)

func (h *Handlers) CreateOrder(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	key := idempotencyKey(c)
	if key == "" {
		return response.BadRequest(c, "An Idempotency-Key header is required for this operation.")
	}

	var req dto.CreateOrderRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	if len(req.Items) == 0 {
		return response.ValidationError(c, []response.APIError{
			{Code: "empty_order", Message: "Add at least one flight or hotel to the order.", Field: "items"},
		})
	}

	outcome, err := h.order.CreateOrder(c.Context(), user.ID, key, c.Body(), req)
	if err != nil {
		return h.idempotencyError(c, err)
	}
	return response.SendRaw(c, outcome.Status, outcome.Body)
}

func (h *Handlers) ListOrders(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	page, limit, offset := pagination(c)
	orders, total, err := h.order.ListOrders(c.Context(), user.ID, page, limit, offset)
	if err != nil {
		return writeError(c, err, "Could not load the orders.")
	}
	return response.OKPage(c, orders, response.NewMeta(page, limit, total), "Orders loaded")
}

func (h *Handlers) GetOrder(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The order id is not a valid UUID.")
	}
	detail, err := h.order.GetOrder(c.Context(), user.ID, id)
	if err != nil {
		return response.NotFound(c, "Order not found.")
	}
	return response.OK(c, detail, "Order loaded")
}

func (h *Handlers) CancelOrder(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The order id is not a valid UUID.")
	}
	err := h.order.CancelOrder(c.Context(), user.ID, id)
	if err != nil {
		if handled, respErr := writeServiceError(c, err); handled {
			return respErr
		}
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return response.NotFound(c, "Order not found.")
		}
		return response.InternalServerError(c, "Could not cancel the order.")
	}
	return response.OK(c, nil, "Order cancelled")
}
