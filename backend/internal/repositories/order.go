package repositories

import (
	"context"

	"github.com/google/uuid"
	"gorm.io/gorm/clause"

	"github.com/travelista/backend/internal/models"
)

func (r *Repository) CreateOrder(ctx context.Context, order *models.Order) error {
	return r.conn(ctx).Create(order).Error
}

func (r *Repository) GetOrderForUser(ctx context.Context, orderID, userID uuid.UUID) (*models.Order, error) {
	var order models.Order
	err := r.conn(ctx).Where("order_id = ? AND user_id = ?", orderID, userID).First(&order).Error
	if err != nil {
		return nil, err
	}
	return &order, nil
}

func (r *Repository) LockOrderForUser(ctx context.Context, orderID, userID uuid.UUID) (*models.Order, error) {
	var order models.Order
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("order_id = ? AND user_id = ?", orderID, userID).First(&order).Error
	if err != nil {
		return nil, err
	}
	return &order, nil
}

func (r *Repository) LockOrder(ctx context.Context, orderID uuid.UUID) (*models.Order, error) {
	var order models.Order
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("order_id = ?", orderID).First(&order).Error
	if err != nil {
		return nil, err
	}
	return &order, nil
}

func (r *Repository) UpdateOrder(ctx context.Context, orderID uuid.UUID, updates map[string]any) error {
	return r.conn(ctx).Model(&models.Order{}).
		Where("order_id = ?", orderID).Updates(updates).Error
}

func (r *Repository) CountOrdersByUser(ctx context.Context, userID uuid.UUID) (int64, error) {
	var total int64
	err := r.conn(ctx).Model(&models.Order{}).Where("user_id = ?", userID).Count(&total).Error
	return total, err
}

func (r *Repository) ListOrdersByUser(ctx context.Context, userID uuid.UUID, limit, offset int) ([]models.Order, error) {
	var orders []models.Order
	err := r.conn(ctx).Where("user_id = ?", userID).Order("created_at DESC").
		Limit(limit).Offset(offset).Find(&orders).Error
	return orders, err
}

func (r *Repository) OrderIDsByUser(ctx context.Context, userID uuid.UUID) ([]uuid.UUID, error) {
	var ids []uuid.UUID
	err := r.conn(ctx).Model(&models.Order{}).Where("user_id = ?", userID).
		Pluck("order_id", &ids).Error
	return ids, err
}
