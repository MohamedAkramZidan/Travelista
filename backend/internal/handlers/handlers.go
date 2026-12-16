// Package handlers contains the HTTP handlers. Handlers parse requests,
// delegate work to services and render the shared response envelope.
package handlers

import "github.com/travelista/backend/internal/services"

type Handlers struct {
	auth    *services.AuthService
	users   *services.UserService
	catalog *services.CatalogService
	booking *services.BookingService
	order   *services.OrderService
	payment *services.PaymentService
}

func New(
	authService *services.AuthService,
	userService *services.UserService,
	catalogService *services.CatalogService,
	bookingService *services.BookingService,
	orderService *services.OrderService,
	paymentService *services.PaymentService,
) *Handlers {
	return &Handlers{
		auth:    authService,
		users:   userService,
		catalog: catalogService,
		booking: bookingService,
		order:   orderService,
		payment: paymentService,
	}
}
