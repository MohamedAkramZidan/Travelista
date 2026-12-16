// Package middleware contains the HTTP middleware shared by the API router.
package middleware

import (
	"strings"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/services"
)

type Middleware struct {
	auth  *auth.Service
	users *services.UserService
}

func New(authService *auth.Service, users *services.UserService) *Middleware {
	return &Middleware{auth: authService, users: users}
}

func (m *Middleware) RequireAuth(c *fiber.Ctx) error {
	header := c.Get(fiber.HeaderAuthorization)
	if !strings.HasPrefix(strings.ToLower(header), "bearer ") {
		return response.Unauthorized(c, "A bearer access token is required.")
	}
	raw := strings.TrimSpace(header[7:])
	profile, err := m.auth.ValidateToken(c.Context(), raw)
	if err != nil {
		return response.Unauthorized(c, "The access token is invalid or has expired.")
	}

	user, err := m.users.EnsureUser(c.Context(), profile)
	if err != nil {
		return response.InternalServerError(c, "Could not synchronise the user profile.")
	}
	c.Locals("user", user)
	return c.Next()
}

func CurrentUser(c *fiber.Ctx) *models.User {
	user, _ := c.Locals("user").(*models.User)
	return user
}
