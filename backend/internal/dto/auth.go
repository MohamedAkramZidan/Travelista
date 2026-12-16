package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/travelista/backend/internal/models"
)

type SessionResponse struct {
	User         UserResponse `json:"user"`
	AccessToken  string       `json:"accessToken"`
	RefreshToken string       `json:"refreshToken"`
	ExpiresIn    int          `json:"expiresIn"`
	ExpiresAt    time.Time    `json:"expiresAt"`
	Provider     string       `json:"provider"`
}

type UserResponse struct {
	ID                 uuid.UUID  `json:"id"`
	FullName           string     `json:"full_name"`
	Email              string     `json:"email"`
	EmailVerifiedAt    *time.Time `json:"email_verified_at"`
	EmailVerified      bool       `json:"emailVerified"`
	Phone              *string    `json:"phone,omitempty"`
	DateOfBirth        *string    `json:"dateOfBirth,omitempty"`
	Nationality        *string    `json:"nationality,omitempty"`
	CountryOfResidence *string    `json:"countryOfResidence,omitempty"`
	City               *string    `json:"city,omitempty"`
	EmergencyName      *string    `json:"emergencyContactName,omitempty"`
	EmergencyPhone     *string    `json:"emergencyContactPhone,omitempty"`
	CreatedAt          time.Time  `json:"created_at"`
	UpdatedAt          time.Time  `json:"updated_at"`
}

func ToUserResponse(u *models.User) UserResponse {
	resp := UserResponse{
		ID:                 u.ID,
		FullName:           u.FullName,
		Email:              u.Email,
		EmailVerifiedAt:    u.EmailVerifiedAt,
		EmailVerified:      u.EmailVerifiedAt != nil,
		Phone:              u.Phone,
		Nationality:        u.Nationality,
		CountryOfResidence: u.CountryOfRes,
		City:               u.City,
		EmergencyName:      u.EmergencyName,
		EmergencyPhone:     u.EmergencyPhone,
		CreatedAt:          u.CreatedAt,
		UpdatedAt:          u.UpdatedAt,
	}
	if u.DateOfBirth != nil {
		dob := u.DateOfBirth.Format("2006-01-02")
		resp.DateOfBirth = &dob
	}
	return resp
}

type RegisterRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	FullName string `json:"full_name"`
	// The frontend also sends fullName in some places.
	FullNameAlt string `json:"fullName"`
}

type LoginRequest struct {
	Email      string `json:"email"`
	Password   string `json:"password"`
	RememberMe bool   `json:"rememberMe"`
}

type RefreshRequest struct {
	RefreshToken string `json:"refresh_token"`
	// The frontend may send refreshToken as well.
	RefreshTokenAlt string `json:"refreshToken"`
}

type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password"`
	NewPassword     string `json:"new_password"`
}

type ResetPasswordRequest struct {
	Email string `json:"email"`
}
