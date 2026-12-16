package handlers

import (
	"strings"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/middleware"
	"github.com/travelista/backend/internal/response"
	"github.com/travelista/backend/internal/services"
	"github.com/travelista/backend/internal/validation"
)

func (h *Handlers) ListDocuments(c *fiber.Ctx) error {
	user := middleware.CurrentUser(c)
	docs, err := h.users.ListDocuments(c.Context(), user.ID)
	if err != nil {
		return response.InternalServerError(c, "Could not load the travel documents.")
	}
	return response.OK(c, docs, "Travel documents loaded")
}

func (h *Handlers) CreateDocument(c *fiber.Ctx) error {
	var req dto.CreateDocumentRequest
	if err := c.BodyParser(&req); err != nil {
		return response.BadRequest(c, "The request body is not valid JSON.")
	}
	var problems []response.APIError
	if !validation.DocumentType(req.DocumentType) {
		problems = append(problems, response.APIError{Code: "invalid_type", Message: "Choose Passport or National ID.", Field: "documentType"})
	}
	if strings.TrimSpace(req.DocumentNumber) == "" {
		problems = append(problems, response.APIError{Code: "required", Message: "Document number is required.", Field: "documentNumber"})
	}
	issue, errIssue := validation.ParseDate(req.IssueDate)
	expiry, errExpiry := validation.ParseDate(req.ExpiryDate)
	if errIssue != nil || errExpiry != nil {
		problems = append(problems, response.APIError{Code: "invalid_date", Message: "Use the YYYY-MM-DD format.", Field: "issueDate"})
	} else if !expiry.After(issue) {
		problems = append(problems, response.APIError{Code: "invalid_date", Message: "The expiry date must be after the issue date.", Field: "expiryDate"})
	}
	if len(problems) > 0 {
		return response.ValidationError(c, problems)
	}

	user := middleware.CurrentUser(c)
	doc, err := h.users.CreateDocument(c.Context(), user.ID, services.CreateDocumentInput{
		DocumentType:   req.DocumentType,
		DocumentNumber: req.DocumentNumber,
		IssuingCountry: req.IssuingCountry,
		IssueDate:      issue,
		ExpiryDate:     expiry,
		IsPrimary:      req.IsPrimary,
	})
	if err != nil {
		return response.InternalServerError(c, "Could not save the travel document.")
	}
	return response.Created(c, doc, "Travel document saved")
}

func (h *Handlers) DeleteDocument(c *fiber.Ctx) error {
	id, ok := parseID(c.Params("id"))
	if !ok {
		return response.BadRequest(c, "The document id is not a valid UUID.")
	}
	user := middleware.CurrentUser(c)
	if err := h.users.DeleteDocument(c.Context(), user.ID, id); err != nil {
		return writeError(c, err, "Could not delete the travel document.")
	}
	return response.OK(c, nil, "Travel document deleted")
}
