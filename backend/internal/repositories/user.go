package repositories

import (
	"context"

	"github.com/google/uuid"

	"github.com/travelista/backend/internal/models"
)

func (r *Repository) FindUserByKeycloakID(ctx context.Context, subject uuid.UUID) (*models.User, error) {
	var user models.User
	err := r.conn(ctx).Where("keycloak_user_id = ?", subject).First(&user).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *Repository) FindUserByEmailLower(ctx context.Context, email string) (*models.User, error) {
	var user models.User
	err := r.conn(ctx).Where("LOWER(email) = ?", email).First(&user).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *Repository) FindUserByID(ctx context.Context, id uuid.UUID) (*models.User, error) {
	var user models.User
	if err := r.conn(ctx).Where("id = ?", id).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *Repository) CreateUser(ctx context.Context, user *models.User) error {
	return r.conn(ctx).Create(user).Error
}

func (r *Repository) SaveUser(ctx context.Context, user *models.User) error {
	return r.conn(ctx).Save(user).Error
}

func (r *Repository) UpdateUserFields(ctx context.Context, id uuid.UUID, updates map[string]any) error {
	return r.conn(ctx).Model(&models.User{}).Where("id = ?", id).Updates(updates).Error
}

func (r *Repository) ListDocumentsByUser(ctx context.Context, userID uuid.UUID) ([]models.TravelDocument, error) {
	var docs []models.TravelDocument
	err := r.conn(ctx).Where("user_id = ?", userID).Order("created_at").Find(&docs).Error
	return docs, err
}

func (r *Repository) ClearPrimaryDocuments(ctx context.Context, userID uuid.UUID) error {
	return r.conn(ctx).Model(&models.TravelDocument{}).
		Where("user_id = ?", userID).Update("is_primary", false).Error
}

func (r *Repository) CreateTravelDocument(ctx context.Context, doc *models.TravelDocument) error {
	return r.conn(ctx).Create(doc).Error
}

func (r *Repository) DeleteTravelDocument(ctx context.Context, id, userID uuid.UUID) (int64, error) {
	result := r.conn(ctx).Where("document_id = ? AND user_id = ?", id, userID).
		Delete(&models.TravelDocument{})
	return result.RowsAffected, result.Error
}
