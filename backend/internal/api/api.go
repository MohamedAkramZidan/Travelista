// Package api wires the HTTP layer: routing, middleware and handler
// registration. Handlers stay thin; business logic lives in services and data
// access lives in repositories.
package api

import (
	"errors"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/config"
	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/handlers"
	"github.com/travelista/backend/internal/middleware"
	"github.com/travelista/backend/internal/repositories"
	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/services"
)

// App carries the dependencies of the HTTP server.
type App struct {
	cfg      *config.Config
	db       *gorm.DB
	handlers *handlers.Handlers
	mw       *middleware.Middleware
}

// New builds the application.
func New(cfg *config.Config, db *gorm.DB, txm *database.TxManager, authService *auth.Service) *App {
	repo := repositories.New(db)

	userService := services.NewUserService(repo, txm)
	authApplication := services.NewAuthService(authService, userService)
	catalogService := services.NewCatalogService(repo)
	bookingService := services.NewBookingService(repo, txm)
	orderService := services.NewOrderService(repo, txm, cfg.Payment.CheckoutTTL)
	paymentService := services.NewPaymentService(repo, txm, cfg.Payment)

	return &App{
		cfg: cfg,
		db:  db,
		handlers: handlers.New(
			authApplication,
			userService,
			catalogService,
			bookingService,
			orderService,
			paymentService,
		),
		mw: middleware.New(authService, userService),
	}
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

	app.Use(middleware.Recover)
	app.Use(middleware.CORS(a.cfg.CORSOrigins))

	app.Get("/healthz", a.health)
	app.Get("/readyz", a.ready)

	v1 := app.Group("/api/v1")

	// Public catalogue.
	v1.Get("/airports", a.handlers.ListAirports)
	v1.Get("/flights", a.handlers.ListFlights)
	v1.Get("/flights/:id", a.handlers.GetFlight)
	v1.Get("/flights/:id/seats", a.handlers.ListFlightSeats)
	v1.Get("/hotels", a.handlers.ListHotels)
	v1.Get("/hotels/:id", a.handlers.GetHotel)
	v1.Get("/hotels/:id/rooms", a.handlers.ListHotelRooms)

	// Authentication: strict rate limit, no token required.
	authGroup := v1.Group("/auth", middleware.RateLimiter(a.cfg.AuthRateLimit))
	authGroup.Post("/register", a.handlers.Register)
	authGroup.Post("/login", a.handlers.Login)
	authGroup.Post("/refresh", a.handlers.Refresh)
	authGroup.Post("/logout", a.handlers.Logout)
	authGroup.Post("/reset-password", a.handlers.ResetPassword)

	// Payment provider callback: public but signature verified.
	v1.Post("/payments/webhook", a.handlers.PaymentWebhook)

	// Protected. The middleware is attached to each prefix so unknown paths
	// still fall through to the 404 handler instead of demanding a token.
	v1.Post("/auth/change-password", a.mw.RequireAuth, a.handlers.ChangePassword)

	me := v1.Group("/me", a.mw.RequireAuth)
	me.Get("", a.handlers.GetMe)
	me.Patch("", a.handlers.UpdateMe)
	me.Get("/documents", a.handlers.ListDocuments)
	me.Post("/documents", a.handlers.CreateDocument)
	me.Delete("/documents/:id", a.handlers.DeleteDocument)
	me.Get("/sessions", a.handlers.ListSessions)

	orders := v1.Group("/orders", a.mw.RequireAuth)
	orders.Post("", a.handlers.CreateOrder)
	orders.Get("", a.handlers.ListOrders)
	orders.Get("/:id", a.handlers.GetOrder)
	orders.Post("/:id/cancel", a.handlers.CancelOrder)
	orders.Post("/:id/payments", a.handlers.CreatePayment)

	payments := v1.Group("/payments", a.mw.RequireAuth)
	payments.Get("/:id", a.handlers.GetPayment)
	payments.Post("/:id/confirm", a.handlers.ConfirmPayment)
	payments.Get("/:id/events", a.handlers.ListPaymentEvents)

	bookings := v1.Group("/bookings", a.mw.RequireAuth)
	bookings.Get("", a.handlers.ListBookings)
	bookings.Get("/:id", a.handlers.GetBooking)
	bookings.Post("/:id/cancel", a.handlers.CancelBooking)

	return app
}

func (a *App) health(c *fiber.Ctx) error {
	return response.OK(c, fiber.Map{"status": "ok"}, "Service is healthy")
}

func (a *App) ready(c *fiber.Ctx) error {
	sqlDB, err := a.db.DB()
	if err != nil {
		return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "Database is not ready")
	}
	if err := sqlDB.Ping(); err != nil {
		return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "Database is not ready")
	}
	return response.OK(c, fiber.Map{"status": "ready"}, "Service is ready")
}
