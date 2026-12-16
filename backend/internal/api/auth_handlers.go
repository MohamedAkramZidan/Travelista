package api

import (
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/response"
)

func (a *App) register(c *fiber.Ctx) error {
	var req registerRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	if req.FullName == "" {
		req.FullName = req.FullNameAlt
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.FullName = strings.TrimSpace(req.FullName)

	var problems []response.APIError
	if !validEmail(req.Email) {
		problems = append(problems, response.APIError{Code: "invalid_email", Message: "Enter a valid email address.", Field: "email"})
	}
	if len(req.Password) < 8 {
		problems = append(problems, response.APIError{Code: "weak_password", Message: "The password must be at least 8 characters.", Field: "password"})
	}
	if len(req.FullName) < 2 {
		problems = append(problems, response.APIError{Code: "invalid_name", Message: "Enter the traveller's full name.", Field: "full_name"})
	}
	if len(problems) > 0 {
		return response.ValidationError(c, problems)
	}

	_, err := a.auth.Register(c.Context(), req.Email, req.Password, req.FullName)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrUserExists):
			return response.Conflict(c, "email_in_use", "An account with this email already exists.")
		case errors.Is(err, auth.ErrUnavailable):
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
		default:
			return response.InternalServerError(c, "Registration failed.")
		}
	}

	tokens, err := a.auth.Login(c.Context(), req.Email, req.Password)
	if err != nil {
		return response.StatusCode(c, fiber.StatusBadGateway, nil, "The account was created but signing in failed.")
	}
	return a.respondWithSession(c, tokens, fiber.StatusCreated)
}

func (a *App) login(c *fiber.Ctx) error {
	var req loginRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	if !validEmail(req.Email) || req.Password == "" {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_credentials", Message: "Enter your email and password.", Field: "email"},
		})
	}

	tokens, err := a.auth.Login(c.Context(), req.Email, req.Password)
	if err != nil {
		if errors.Is(err, auth.ErrInvalidCredentials) {
			return response.Unauthorized(c, "The email or password is incorrect.")
		}
		return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
	}
	return a.respondWithSession(c, tokens, fiber.StatusOK)
}

func (a *App) refresh(c *fiber.Ctx) error {
	var req refreshRequest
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

	tokens, err := a.auth.Refresh(c.Context(), raw)
	if err != nil {
		return response.Unauthorized(c, "The session has expired. Please sign in again.")
	}
	return a.respondWithSession(c, tokens, fiber.StatusOK)
}

func (a *App) logout(c *fiber.Ctx) error {
	var req refreshRequest
	_ = c.BodyParser(&req)
	raw := req.RefreshToken
	if raw == "" {
		raw = req.RefreshTokenAlt
	}
	if raw != "" {
		_ = a.auth.Logout(c.Context(), raw)
	}
	return response.OK(c, nil, "Signed out")
}

func (a *App) changePassword(c *fiber.Ctx) error {
	var req changePasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	if len(req.NewPassword) < 8 {
		return response.ValidationError(c, []response.APIError{
			{Code: "weak_password", Message: "The new password must be at least 8 characters.", Field: "new_password"},
		})
	}
	user := a.currentUser(c)
	if err := a.auth.ChangePassword(c.Context(), user.Email, req.CurrentPassword, req.NewPassword); err != nil {
		switch {
		case errors.Is(err, auth.ErrInvalidCredentials):
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_password", Message: "The current password is incorrect.", Field: "current_password"},
			})
		default:
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
		}
	}
	return response.OK(c, nil, "Password updated")
}

func (a *App) resetPassword(c *fiber.Ctx) error {
	var req resetPasswordRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	if !validEmail(req.Email) {
		return response.ValidationError(c, []response.APIError{
			{Code: "invalid_email", Message: "Enter a valid email address.", Field: "email"},
		})
	}
	if err := a.auth.SendResetEmail(c.Context(), req.Email); err != nil {
		if errors.Is(err, auth.ErrEmailUnavailable) {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil,
				"Password reset email is not configured on this deployment. Ask an administrator to reset the password.")
		}
		return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
	}
	// Always the same answer, whether or not the address exists.
	return response.OK(c, nil, "If the address belongs to an account, a reset email has been sent.")
}

func (a *App) respondWithSession(c *fiber.Ctx, tokens *auth.TokenSet, status int) error {
	profile, err := a.auth.ValidateToken(c.Context(), tokens.AccessToken)
	if err != nil {
		return response.StatusCode(c, fiber.StatusBadGateway, nil, "The identity provider returned an unusable token.")
	}
	user, err := a.ensureUser(profile)
	if err != nil {
		return response.InternalServerError(c, "Could not synchronise the user profile.")
	}

	expiresIn := tokens.ExpiresIn
	if expiresIn <= 0 {
		expiresIn = 300
	}
	session := sessionResponse{
		User:         toUserResponse(user),
		AccessToken:  tokens.AccessToken,
		RefreshToken: tokens.RefreshToken,
		ExpiresIn:    expiresIn,
		ExpiresAt:    time.Now().Add(time.Duration(expiresIn) * time.Second).UTC(),
		Provider:     "keycloak",
	}
	message := "Signed in successfully"
	if status == fiber.StatusCreated {
		message = "Account created"
	}
	return response.Send(c, status, true, session, message, nil)
}
