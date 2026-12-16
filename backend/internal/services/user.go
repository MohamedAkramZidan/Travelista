package services

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/dto"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/repositories"
	"github.com/travelista/backend/internal/validation"
)

type UserService struct {
	repo *repositories.Repository
	txm  *database.TxManager
}

func NewUserService(repo *repositories.Repository, txm *database.TxManager) *UserService {
	return &UserService{repo: repo, txm: txm}
}

// EnsureUser maps the Keycloak subject to the application row, creating it on
// first sight. The application never trusts a user id from the request body.
func (s *UserService) EnsureUser(ctx context.Context, profile *auth.Profile) (*models.User, error) {
	subject, err := uuid.Parse(profile.Subject)
	if err != nil {
		return nil, err
	}

	user, err := s.repo.FindUserByKeycloakID(ctx, subject)
	if err == nil {
		return user, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	created := models.User{
		ID:             uuid.New(),
		KeycloakUserID: &subject,
		FullName:       profile.Name,
		Email:          strings.ToLower(profile.Email),
	}
	if created.FullName == "" {
		created.FullName = profile.Username
	}
	if profile.EmailVerified {
		now := time.Now()
		created.EmailVerifiedAt = &now
	}

	if err := s.repo.CreateUser(ctx, &created); err != nil {
		if database.IsUniqueViolation(err) {
			// A legacy row already owns this email; link it instead of failing.
			existing, findErr := s.repo.FindUserByEmailLower(ctx, created.Email)
			if findErr == nil {
				existing.KeycloakUserID = &subject
				if updateErr := s.repo.SaveUser(ctx, existing); updateErr == nil {
					return existing, nil
				}
			}
		}
		return nil, err
	}
	return &created, nil
}

func (s *UserService) UpdateProfile(ctx context.Context, userID uuid.UUID, req dto.UpdateMeRequest) (*dto.UserResponse, error) {
	updates := map[string]any{"updated_at": time.Now()}

	if req.FullName != nil {
		updates["full_name"] = strings.TrimSpace(*req.FullName)
	}
	if req.DateOfBirth != nil {
		if *req.DateOfBirth == "" {
			updates["date_of_birth"] = nil
		} else {
			dob, err := validation.ParseDate(*req.DateOfBirth)
			if err != nil {
				return nil, unprocessableError("invalid_date", "Use the YYYY-MM-DD format.")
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

	if err := s.repo.UpdateUserFields(ctx, userID, updates); err != nil {
		return nil, fmt.Errorf("%w: %v", ErrProfileUpdate, err)
	}
	user, err := s.repo.FindUserByID(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrProfileReload, err)
	}
	resp := dto.ToUserResponse(user)
	return &resp, nil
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

func (s *UserService) ListDocuments(ctx context.Context, userID uuid.UUID) ([]dto.DocumentResponse, error) {
	docs, err := s.repo.ListDocumentsByUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]dto.DocumentResponse, 0, len(docs))
	for _, doc := range docs {
		out = append(out, dto.ToDocumentResponse(doc))
	}
	return out, nil
}

type CreateDocumentInput struct {
	DocumentType   string
	DocumentNumber string
	IssuingCountry string
	IssueDate      time.Time
	ExpiryDate     time.Time
	IsPrimary      bool
}

func (s *UserService) CreateDocument(ctx context.Context, userID uuid.UUID, input CreateDocumentInput) (dto.DocumentResponse, error) {
	doc := models.TravelDocument{
		ID:             uuid.New(),
		UserID:         userID,
		DocumentType:   input.DocumentType,
		DocumentNumber: strings.TrimSpace(input.DocumentNumber),
		IssuingCountry: strings.ToUpper(strings.TrimSpace(input.IssuingCountry)),
		IssueDate:      input.IssueDate,
		ExpiryDate:     input.ExpiryDate,
		IsPrimary:      input.IsPrimary,
	}
	err := s.txm.Do(ctx, func(tx *gorm.DB) error {
		repo := s.repo.WithTx(tx)
		if doc.IsPrimary {
			if err := repo.ClearPrimaryDocuments(ctx, userID); err != nil {
				return err
			}
		}
		return repo.CreateTravelDocument(ctx, &doc)
	})
	if err != nil {
		return dto.DocumentResponse{}, err
	}
	return dto.ToDocumentResponse(doc), nil
}

func (s *UserService) DeleteDocument(ctx context.Context, userID, documentID uuid.UUID) error {
	rows, err := s.repo.DeleteTravelDocument(ctx, documentID, userID)
	if err != nil {
		return err
	}
	if rows == 0 {
		return notFoundError("not_found", "Travel document not found.")
	}
	return nil
}
