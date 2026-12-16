package api

import (
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
)

type documentResponse struct {
	ID             uuid.UUID `json:"id"`
	DocumentType   string    `json:"documentType"`
	DocumentNumber string    `json:"documentNumber"`
	IssuingCountry string    `json:"issuingCountry"`
	IssueDate      string    `json:"issueDate"`
	ExpiryDate     string    `json:"expiryDate"`
	IsPrimary      bool      `json:"isPrimary"`
}

func toDocumentResponse(d models.TravelDocument) documentResponse {
	return documentResponse{
		ID:             d.ID,
		DocumentType:   d.DocumentType,
		DocumentNumber: d.DocumentNumber,
		IssuingCountry: d.IssuingCountry,
		IssueDate:      d.IssueDate.Format("2006-01-02"),
		ExpiryDate:     d.ExpiryDate.Format("2006-01-02"),
		IsPrimary:      d.IsPrimary,
	}
}

func (a *App) listDocuments(c *fiber.Ctx) error {
	user := a.currentUser(c)
	var docs []models.TravelDocument
	if err := a.db.Where("user_id = ?", user.ID).Order("created_at").Find(&docs).Error; err != nil {
		return response.InternalServerError(c, "Could not load the travel documents.")
	}
	out := make([]documentResponse, 0, len(docs))
	for _, d := range docs {
		out = append(out, toDocumentResponse(d))
	}
	return response.OK(c, out, "Travel documents loaded")
}

type createDocumentRequest struct {
	DocumentType   string `json:"documentType"`
	DocumentNumber string `json:"documentNumber"`
	IssuingCountry string `json:"issuingCountry"`
	IssueDate      string `json:"issueDate"`
	ExpiryDate     string `json:"expiryDate"`
	IsPrimary      bool   `json:"isPrimary"`
}

func (a *App) createDocument(c *fiber.Ctx) error {
	var req createDocumentRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	var problems []response.APIError
	if req.DocumentType != "Passport" && req.DocumentType != "National ID" {
		problems = append(problems, response.APIError{Code: "invalid_type", Message: "Choose Passport or National ID.", Field: "documentType"})
	}
	if strings.TrimSpace(req.DocumentNumber) == "" {
		problems = append(problems, response.APIError{Code: "required", Message: "Document number is required.", Field: "documentNumber"})
	}
	issue, errIssue := parseDate(req.IssueDate)
	expiry, errExpiry := parseDate(req.ExpiryDate)
	if errIssue != nil || errExpiry != nil {
		problems = append(problems, response.APIError{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "issueDate"})
	} else if !expiry.After(issue) {
		problems = append(problems, response.APIError{Code: "invalid_date", Message: "The expiry date must be after the issue date.", Field: "expiryDate"})
	}
	if len(problems) > 0 {
		return response.ValidationError(c, problems)
	}

	user := a.currentUser(c)
	doc := models.TravelDocument{
		ID:             uuid.New(),
		UserID:         user.ID,
		DocumentType:   req.DocumentType,
		DocumentNumber: strings.TrimSpace(req.DocumentNumber),
		IssuingCountry: strings.ToUpper(strings.TrimSpace(req.IssuingCountry)),
		IssueDate:      issue,
		ExpiryDate:     expiry,
		IsPrimary:      req.IsPrimary,
	}
	err := a.db.Transaction(func(tx *gorm.DB) error {
		if doc.IsPrimary {
			if err := tx.Model(&models.TravelDocument{}).Where("user_id = ?", user.ID).
				Update("is_primary", false).Error; err != nil {
				return err
			}
		}
		return tx.Create(&doc).Error
	})
	if err != nil {
		return response.InternalServerError(c, "Could not save the travel document.")
	}
	return response.Created(c, toDocumentResponse(doc), "Travel document saved")
}

func (a *App) deleteDocument(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The document id is not a valid UUID.")
	}
	user := a.currentUser(c)
	res := a.db.Where("document_id = ? AND user_id = ?", id, user.ID).Delete(&models.TravelDocument{})
	if res.Error != nil {
		return response.InternalServerError(c, "Could not delete the travel document.")
	}
	if res.RowsAffected == 0 {
		return response.NotFound(c, "Travel document not found.")
	}
	return response.OK(c, nil, "Travel document deleted")
}
