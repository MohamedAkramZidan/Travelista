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

func (h *Handlers) Register(c *fiber.Ctx) error {
	var req dto.RegisterRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	if req.FullName == "" {
		req.FullName = req.FullNameAlt
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.FullName = strings.TrimSpace(req.FullName)

	var problems []response.APIError
	if !validation.Email(req.Email) {
		problems = append(problems, response.APIError{Code: "invalid_email", Message: "Enter a valid email address.", Field: "email"})
	}
	if !validation.Password(req.Password) {
		problems = append(problems, response.APIError{Code: "weak_password", Message: "The password must be at least 8 characters.", Field: "password"})
	}
	if len(req.FullName) < 2 {
		problems = append(problems, response.APIError{Code: "invalid_name", Message: "Enter the traveller's full name.", Field: "full_name"})
	}
	if len(problems) > 0 {
		return response.ValidationError(c, problems)
	}

	session, err := h.auth.Register(c.Context(), req.Email, req.Password, req.FullName)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrUserExists):
			return response.Conflict(c, "email_in_use", "An account with this email already exists.")
		case errors.Is(err, auth.ErrUnavailable):
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
		case errors.Is(err, services.ErrSignInAfterRegistration):
			return response.StatusCode(c, fiber.StatusBadGateway, nil, "The account was created but signing in failed.")
		case errors.Is(err, services.ErrUnusableToken):
			return response.StatusCode(c, fiber.StatusBadGateway, nil, "The identity provider returned an unusable token.")
		case errors.Is(err, services.ErrUserSync):
			return response.InternalServerError(c, "Could not synchronise the user profile.")
		default:
			return response.InternalServerError(c, "Registration failed.")
		}
	}
	return response.Send(c, fiber.StatusCreated, true, session, "Account created", nil)
}

func (h *Handlers) Login(c *fiber.Ctx) error {
	var req dto.LoginRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	if !validation.Email(req.Email) || req.Password == "" {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_credentials", Message: "Enter your email and password.", Field: "email"},
		})
	}

	session, err := h.auth.Login(c.Context(), req.Email, req.Password)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrInvalidCredentials):
			return response.Unauthorized(c, "The email or password is incorrect.")
		case errors.Is(err, services.ErrUnusableToken):
			return response.StatusCode(c, fiber.StatusBadGateway, nil, "The identity provider returned an unusable token.")
		case errors.Is(err, services.ErrUserSync):
			return response.InternalServerError(c, "Could not synchronise the user profile.")
		default:
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
		}
	}
	return response.Send(c, fiber.StatusOK, true, session, "Signed in successfully", nil)
}

func (h *Handlers) Refresh(c *fiber.Ctx) error {
	var req dto.RefreshRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	raw := req.RefreshToken
	if raw == "" {
		raw = req.RefreshTokenAlt
	}
	if raw == "" {
		return response.ValidationError(c, []response.APIError{
			{Code: "missing_refresh_token", Message: "A refresh token is required.", Field: "refresh_token"},
		})
	}

	session, err := h.auth.Refresh(c.Context(), raw)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrUnusableToken):
			return response.StatusCode(c, fiber.StatusBadGateway, nil, "The identity provider returned an unusable token.")
		case errors.Is(err, services.ErrUserSync):
			return response.InternalServerError(c, "Could not synchronise the user profile.")
		default:
			return response.Unauthorized(c, "The session has expired. Please sign in again.")
		}
	}
	return response.Send(c, fiber.StatusOK, true, session, "Signed in successfully", nil)
}

func (h *Handlers) Logout(c *fiber.Ctx) error {
	var req dto.RefreshRequest
	_ = c.BodyParser(&req)
	raw := req.RefreshToken
	if raw == "" {
		raw = req.RefreshTokenAlt
	}
	if raw != "" {
		_ = h.auth.Logout(c.Context(), raw)
	}
	return response.OK(c, nil, "Signed out")
}

func (h *Handlers) ChangePassword(c *fiber.Ctx) error {
	var req dto.ChangePasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	if !validation.Password(req.NewPassword) {
		return response.ValidationError(c, []response.APIError{
			{Code: "weak_password", Message: "The new password must be at least 8 characters.", Field: "new_password"},
		})
	}
	user := middleware.CurrentUser(c)
	if err := h.auth.ChangePassword(c.Context(), user.Email, req.CurrentPassword, req.NewPassword); err != nil {
		if errors.Is(err, auth.ErrInvalidCredentials) {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_password", Message: "The current password is incorrect.", Field: "current_password"},
			})
		}
		return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
	}
	return response.OK(c, nil, "Password updated")
}

func (h *Handlers) ResetPassword(c *fiber.Ctx) error {
	var req dto.ResetPasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	if !validation.Email(req.Email) {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_email", Message: "Enter a valid email address.", Field: "email"},
		})
	}
	if err := h.auth.ResetPassword(c.Context(), req.Email); err != nil {
		if errors.Is(err, auth.ErrEmailUnavailable) {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil,
				"Password reset email is not configured on this deployment. Ask an administrator to reset the password.")
		}
		return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
	}
	// Always the same answer, whether or not the address exists.
	return response.OK(c, nil, "If the address belongs to an account, a reset email has been sent.")
}
