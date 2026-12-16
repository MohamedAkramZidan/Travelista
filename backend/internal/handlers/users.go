package handlers

import (
	"errors"
	"strings"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/middleware"
	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/services"
	"github.com/travelista/backend/internal/validation"
)

func (h *Handlers) GetMe(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	return response.OK(c, dto.ToUserResponse(user), "Profile loaded")
}

func (h *Handlers) UpdateMe(c *fiber.Ctx) error {
	var req dto.UpdateMeRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	if req.FullName != nil {
		name := strings.TrimSpace(*req.FullName)
		if len(name) < 2 {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_name", Message: "Enter your full name.", Field: "fullName"},
			})
		}
	}
	if req.DateOfBirth != nil && *req.DateOfBirth != "" {
		if _, err := validation.ParseDate(*req.DateOfBirth); err != nil {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "dateOfBirth"},
			})
		}
	}

	user := middleware.CurrentUser(c)
	resp, err := h.users.UpdateProfile(c.Context(), user.ID, req)
	if err != nil {
		if handled, respErr := writeServiceError(c, err); handled {
			return respErr
		}
		if errors.Is(err, services.ErrProfileReload) {
			return response.InternalServerError(c, "Could not reload the profile.")
		}
		return response.InternalServerError(c, "Could not update the profile.")
	}
	return response.OK(c, resp, "Profile updated")
}

func (h *Handlers) ListSessions(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	if user.KeycloakUserID == nil {
		return response.OK(c, []dto.SessionItem{}, "No sessions")
	}
	sessions, err := h.auth.ListSessions(c.Context(), user)
	if err != nil {
		if errors.Is(err, auth.ErrUnavailable) {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
		}
		return response.OK(c, []dto.SessionItem{}, "No sessions")
	}
	return response.OK(c, sessions, "Sessions loaded")
}
