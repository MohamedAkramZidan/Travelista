package models

import (
	"time"

	"github.com/google/uuid"
)

type User struct {
	ID              uuid.UUID  `gorm:"column:id;primaryKey"`
	KeycloakUserID  *uuid.UUID `gorm:"column:keycloak_user_id"`
	FullName        string     `gorm:"column:full_name"`
	Email           string     `gorm:"column:email"`
	EmailVerifiedAt *time.Time `gorm:"column:email_verified_at"`
	Phone           *string    `gorm:"column:phone"`
	DateOfBirth     *time.Time `gorm:"column:date_of_birth;type:date"`
	Nationality     *string    `gorm:"column:nationality"`
	CountryOfRes    *string    `gorm:"column:country_of_residence"`
	City            *string    `gorm:"column:city"`
	EmergencyName   *string    `gorm:"column:emergency_contact_name"`
	EmergencyPhone  *string    `gorm:"column:emergency_contact_phone"`
	CreatedAt       time.Time  `gorm:"column:created_at"`
	UpdatedAt       time.Time  `gorm:"column:updated_at"`
	DeletedAt       *time.Time `gorm:"column:deleted_at"`
}

func (User) TableName() string { return "users" }

type TravelDocument struct {
	ID             uuid.UUID `gorm:"column:document_id;primaryKey"`
	UserID         uuid.UUID `gorm:"column:user_id"`
	DocumentType   string    `gorm:"column:document_type"`
	DocumentNumber string    `gorm:"column:document_number"`
	IssuingCountry string    `gorm:"column:issuing_country"`
	IssueDate      time.Time `gorm:"column:issue_date;type:date"`
	ExpiryDate     time.Time `gorm:"column:expiry_date;type:date"`
	IsPrimary      bool      `gorm:"column:is_primary"`
	CreatedAt      time.Time `gorm:"column:created_at"`
}

func (TravelDocument) TableName() string { return "travel_documents" }
