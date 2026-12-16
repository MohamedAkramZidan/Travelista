package dto

import (
	"github.com/google/uuid"

	"github.com/travelista/backend/internal/models"
)

type DocumentResponse struct {
	ID             uuid.UUID `json:"id"`
	DocumentType   string    `json:"documentType"`
	DocumentNumber string    `json:"documentNumber"`
	IssuingCountry string    `json:"issuingCountry"`
	IssueDate      string    `json:"issueDate"`
	ExpiryDate     string    `json:"expiryDate"`
	IsPrimary      bool      `json:"isPrimary"`
}

func ToDocumentResponse(d models.TravelDocument) DocumentResponse {
	return DocumentResponse{
		ID:             d.ID,
		DocumentType:   d.DocumentType,
		DocumentNumber: d.DocumentNumber,
		IssuingCountry: d.IssuingCountry,
		IssueDate:      d.IssueDate.Format("2006-01-02"),
		ExpiryDate:     d.ExpiryDate.Format("2006-01-02"),
		IsPrimary:      d.IsPrimary,
	}
}

type CreateDocumentRequest struct {
	DocumentType   string `json:"documentType"`
	DocumentNumber string `json:"documentNumber"`
	IssuingCountry string `json:"issuingCountry"`
	IssueDate      string `json:"issueDate"`
	ExpiryDate     string `json:"expiryDate"`
	IsPrimary      bool   `json:"isPrimary"`
}
