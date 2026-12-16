package api

import (
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
)

func (a *App) getMe(c *fiber.Ctx) error {
	user := a.currentUser(c)
	return response.OK(c, toUserResponse(user), "Profile loaded")
}

type updateMeRequest struct {
	FullName           *string `json:"fullName"`
	Phone              *string `json:"phone"`
	DateOfBirth        *string `json:"dateOfBirth"`
	Nationality        *string `json:"nationality"`
	CountryOfResidence *string `json:"countryOfResidence"`
	City               *string `json:"city"`
	EmergencyName      *string `json:"emergencyContactName"`
	EmergencyPhone     *string `json:"emergencyContactPhone"`
}

func (a *App) updateMe(c *fiber.Ctx) error {
	var req updateMeRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	user := a.currentUser(c)
	updates := map[string]any{"updated_at": time.Now()}

	if req.FullName != nil {
		name := strings.TrimSpace(*req.FullName)
		if len(name) < 2 {
			return response.ValidationError(c, []response.APIError{
				{Code: "invalid_name", Message: "Enter your full name.", Field: "fullName"},
			})
		}
		updates["full_name"] = name
	}
	if req.DateOfBirth != nil {
		if *req.DateOfBirth == "" {
			updates["date_of_birth"] = nil
		} else {
			dob, err := parseDate(*req.DateOfBirth)
			if err != nil {
				return response.ValidationError(c, []response.APIError{
					{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "dateOfBirth"},
				})
			}
			updates["date_of_birth"] = dob
		}
	}
	setIfPresent(updates, "phone", req.Phone)
	setIfPresent(updates, "nationality", req.Nationality)
	setIfPresent(updates, "country_of_residence", req.CountryOfResidence)
	setIfPresent(updates, "city", req.City)
	setIfPresent(updates, "emergency_contact_name", req.EmergencyName)
	setIfPresent(updates, "emergency_contact_phone", req.EmergencyPhone)

	if err := a.db.Model(&models.User{}).Where("id = ?", user.ID).Updates(updates).Error; err != nil {
		return response.InternalServerError(c, "Could not update the profile.")
	}
	if err := a.db.First(user, "id = ?", user.ID).Error; err != nil {
		return response.InternalServerError(c, "Could not reload the profile.")
	}
	return response.OK(c, toUserResponse(user), "Profile updated")
}

func setIfPresent(updates map[string]any, column string, value *string) {
	if value == nil {
		return
	}
	trimmed := strings.TrimSpace(*value)
	if trimmed == "" {
		updates[column] = nil
		return
	}
	updates[column] = trimmed
}

type sessionItem struct {
	ID         string    `json:"id"`
	DeviceName string    `json:"deviceName"`
	Location   string    `json:"location"`
	LastActive time.Time `json:"lastActive"`
	IsCurrent  bool      `json:"isCurrent"`
}

func (a *App) listSessions(c *fiber.Ctx) error {
	user := a.currentUser(c)
	if user.KeycloakUserID == nil {
		return response.OK(c, []sessionItem{}, "No sessions")
	}
	sessions, err := a.auth.Sessions(c.Context(), user.KeycloakUserID.String())
	if err != nil {
		if errors.Is(err, auth.ErrUnavailable) {
			return response.StatusCode(c, fiber.StatusServiceUnavailable, nil, "The identity provider is unavailable.")
		}
		return response.OK(c, []sessionItem{}, "No sessions")
	}
	out := make([]sessionItem, 0, len(sessions))
	for i, s := range sessions {
		out = append(out, sessionItem{
			ID:         s.ID,
			DeviceName: "Keycloak session",
			Location:   s.IPAddress,
			LastActive: s.LastAccess,
			IsCurrent:  i == 0,
		})
	}
	return response.OK(c, out, "Sessions loaded")
}
