package dto

import "time"

type UpdateMeRequest struct {
	FullName           *string `json:"fullName"`
	Phone              *string `json:"phone"`
	DateOfBirth        *string `json:"dateOfBirth"`
	Nationality        *string `json:"nationality"`
	CountryOfResidence *string `json:"countryOfResidence"`
	City               *string `json:"city"`
	EmergencyName      *string `json:"emergencyContactName"`
	EmergencyPhone     *string `json:"emergencyContactPhone"`
}

type SessionItem struct {
	ID         string    `json:"id"`
	DeviceName string    `json:"deviceName"`
	Location   string    `json:"location"`
	LastActive time.Time `json:"lastActive"`
	IsCurrent  bool      `json:"isCurrent"`
}
