// Package api contains the HTTP layer: routing, middleware, validation and
// handlers. Handlers stay thin; reusable logic lives in the packages they call.
package api

import (
	"errors"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/config"
	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/response"
)

// App carries the dependencies of every handler.
type App struct {
	cfg  *config.Config
	db   *gorm.DB
	txm  *database.TxManager
	auth *auth.Service
}

// New builds the application.
func New(cfg *config.Config, db *gorm.DB, txm *database.TxManager, authService *auth.Service) *App {
	return &App{cfg: cfg, db: db, txm: txm, auth: authService}
}

// Router wires every endpoint.
func (a *App) Router() *fiber.App {
	app := fiber.New(fiber.Config{
		ReadTimeout:  a.cfg.ReadTimeout,
		WriteTimeout: a.cfg.WriteTimeout,
		IdleTimeout:  a.cfg.IdleTimeout,
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			var fe *fiber.Error
			if errors.As(err, &fe) {
				switch fe.Code {
				case fiber.StatusNotFound:
					return response.NotFound(c, "The requested endpoint does not exist.")
				case fiber.StatusMethodNotAllowed:
					return response.Fail(c, fiber.StatusMethodNotAllowed, "method_not_allowed", "Method not allowed.")
				}
			}
			return response.InternalServerError(c, "An unexpected error occurred.")
		},
	})

	app.Use(recoverMiddleware)
	app.Use(corsMiddleware(a.cfg.CORSOrigins))

	app.Get("/healthz", func(c *fiber.Ctx) error {
		return response.OK(c, fiber.Map{"status": "ok"}, "Service is healthy")
	})
	app.Get("/readyz", func(c *fiber.Ctx) error {
		sqlDB, err := a.db.DB()
		if err != nil {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "Database is not ready")
		}
		if err := sqlDB.Ping(); err != nil {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "Database is not ready")
		}
		return response.OK(c, fiber.Map{"status": "ready"}, "Service is ready")
	})

	v1 := app.Group("/api/v1")

	// Public catalogue.
	v1.Get("/airports", a.listAirports)
	v1.Get("/flights", a.listFlights)
	v1.Get("/flights/:id", a.getFlight)
	v1.Get("/flights/:id/seats", a.listFlightSeats)
	v1.Get("/hotels", a.listHotels)
	v1.Get("/hotels/:id", a.getHotel)
	v1.Get("/hotels/:id/rooms", a.listHotelRooms)

	// Authentication: strict rate limit, no token required.
	authGroup := v1.Group("/auth", rateLimiter(a.cfg.AuthRateLimit))
	authGroup.Post("/register", a.register)
	authGroup.Post("/login", a.login)
	authGroup.Post("/refresh", a.refresh)
	authGroup.Post("/logout", a.logout)
	authGroup.Post("/reset-password", a.resetPassword)

	// Payment provider callback: public but signature verified.
	v1.Post("/payments/webhook", a.paymentWebhook)

	// Protected. The middleware is attached to each prefix so unknown paths
	// still fall through to the 404 handler instead of demanding a token.
	v1.Post("/auth/change-password", a.requireAuth, a.changePassword)

	me := v1.Group("/me", a.requireAuth)
	me.Get("", a.getMe)
	me.Patch("", a.updateMe)
	me.Get("/documents", a.listDocuments)
	me.Post("/documents", a.createDocument)
	me.Delete("/documents/:id", a.deleteDocument)
	me.Get("/sessions", a.listSessions)

	orders := v1.Group("/orders", a.requireAuth)
	orders.Post("", a.createOrder)
	orders.Get("", a.listOrders)
	orders.Get("/:id", a.getOrder)
	orders.Post("/:id/cancel", a.cancelOrder)
	orders.Post("/:id/payments", a.createPayment)

	payments := v1.Group("/payments", a.requireAuth)
	payments.Get("/:id", a.getPayment)
	payments.Post("/:id/confirm", a.confirmPayment)
	payments.Get("/:id/events", a.listPaymentEvents)

	bookings := v1.Group("/bookings", a.requireAuth)
	bookings.Get("", a.listBookings)
	bookings.Get("/:id", a.getBooking)
	bookings.Post("/:id/cancel", a.cancelBooking)

	return app
}
