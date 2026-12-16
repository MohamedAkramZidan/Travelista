package api

import (
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
)

func (a *App) requireAuth(c *fiber.Ctx) error {
	header := c.Get(fiber.HeaderAuthorization)
	if !strings.HasPrefix(strings.ToLower(header), "bearer ") {
		return response.Unauthorized(c, "A bearer access token is required.")
	}
	raw := strings.TrimSpace(header[7:])
	profile, err := a.auth.ValidateToken(c.Context(), raw)
	if err != nil {
		return response.Unauthorized(c, "The access token is invalid or has expired.")
	}

	user, err := a.ensureUser(profile)
	if err != nil {
		return response.InternalServerError(c, "Could not synchronise the user profile.")
	}
	c.Locals("user", user)
	c.Locals("profile", profile)
	return c.Next()
}

// ensureUser maps the Keycloak subject to the application row, creating it on
// first sight. The application never trusts a user id from the request body.
func (a *App) ensureUser(profile *auth.Profile) (*models.User, error) {
	subject, err := uuid.Parse(profile.Subject)
	if err != nil {
		return nil, err
	}

	var user models.User
	err = a.db.Where("keycloak_user_id = ?", subject).First(&user).Error
	if err == nil {
		return &user, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	user = models.User{
		ID:             uuid.New(),
		KeycloakUserID: &subject,
		FullName:       profile.Name,
		Email:          strings.ToLower(profile.Email),
	}
	if user.FullName == "" {
		user.FullName = profile.Username
	}
	if profile.EmailVerified {
		now := time.Now()
		user.EmailVerifiedAt = &now
	}

	if err := a.db.Create(&user).Error; err != nil {
		if database.IsUniqueViolation(err) {
			// A legacy row already owns this email; link it instead of failing.
			var existing models.User
			if findErr := a.db.Where("lower(email) = ?", user.Email).First(&existing).Error; findErr == nil {
				existing.KeycloakUserID = &subject
				if updateErr := a.db.Save(&existing).Error; updateErr == nil {
					return &existing, nil
				}
			}
		}
		return nil, err
	}
	return &user, nil
}

func (a *App) currentUser(c *fiber.Ctx) *models.User {
	user, _ := c.Locals("user").(*models.User)
	return user
}

func recoverMiddleware(c *fiber.Ctx) (err error) {
	defer func() {
		if r := recover(); r != nil {
			err = response.InternalServerError(c, "An unexpected error occurred.")
		}
	}()
	return c.Next()
}

func corsMiddleware(origins []string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		origin := c.Get(fiber.HeaderOrigin)
		for _, allowed := range origins {
			if allowed == "*" || allowed == origin {
				c.Set(fiber.HeaderAccessControlAllowOrigin, origin)
				c.Set(fiber.HeaderAccessControlAllowCredentials, "true")
				c.Set(fiber.HeaderAccessControlAllowHeaders, "Authorization,Content-Type,Idempotency-Key")
				c.Set(fiber.HeaderAccessControlAllowMethods, "GET,POST,PATCH,DELETE,OPTIONS")
				c.Set(fiber.HeaderVary, fiber.HeaderOrigin)
				break
			}
		}
		if c.Method() == fiber.MethodOptions {
			// The project forbids empty 204 responses; preflights get the same
			// envelope as everything else (browsers ignore the body).
			return response.OK(c, nil, "CORS preflight accepted")
		}
		return c.Next()
	}
}

// rateLimiter keeps a tiny in-memory fixed window counter. It is enough for the
// authentication endpoints of a single instance.
func rateLimiter(perMinute int) fiber.Handler {
	if perMinute <= 0 {
		return func(c *fiber.Ctx) error { return c.Next() }
	}
	type window struct {
		start time.Time
		count int
	}
	windows := make(map[string]*window)
	return func(c *fiber.Ctx) error {
		ip := c.IP()
		now := time.Now()
		w, ok := windows[ip]
		if !ok || now.Sub(w.start) > time.Minute {
			w = &window{start: now}
			windows[ip] = w
		}
		if len(windows) > 10000 {
			windows = make(map[string]*window)
		}
		w.count++
		if w.count > perMinute {
			return response.TooManyRequests(c, "Too many attempts. Try again in a minute.")
		}
		return c.Next()
	}
}
