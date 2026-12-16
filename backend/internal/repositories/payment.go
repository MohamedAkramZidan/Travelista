package repositories

import (
	"context"

	"github.com/google/uuid"
	"gorm.io/gorm/clause"

	"github.com/travelista/backend/internal/models"
)

func (r *Repository) CreatePayment(ctx context.Context, payment *models.Payment) error {
	return r.conn(ctx).Create(payment).Error
}

func (r *Repository) UpdatePayment(ctx context.Context, paymentID uuid.UUID, updates map[string]any) error {
	return r.conn(ctx).Model(&models.Payment{}).
		Where("payment_id = ?", paymentID).Updates(updates).Error
}

func (r *Repository) FindPaymentForUser(ctx context.Context, paymentID, userID uuid.UUID) (*models.Payment, error) {
	var payment models.Payment
	err := r.conn(ctx).Where("payment_id = ? AND user_id = ?", paymentID, userID).First(&payment).Error
	if err != nil {
		return nil, err
	}
	return &payment, nil
}

func (r *Repository) FindPaymentByID(ctx context.Context, paymentID uuid.UUID) (*models.Payment, error) {
	var payment models.Payment
	err := r.conn(ctx).Where("payment_id = ?", paymentID).First(&payment).Error
	if err != nil {
		return nil, err
	}
	return &payment, nil
}

func (r *Repository) LockPayment(ctx context.Context, paymentID uuid.UUID) (*models.Payment, error) {
	var payment models.Payment
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("payment_id = ?", paymentID).First(&payment).Error
	if err != nil {
		return nil, err
	}
	return &payment, nil
}

func (r *Repository) LockPaymentForUser(ctx context.Context, paymentID, userID uuid.UUID) (*models.Payment, error) {
	var payment models.Payment
	err := r.conn(ctx).Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("payment_id = ? AND user_id = ?", paymentID, userID).First(&payment).Error
	if err != nil {
		return nil, err
	}
	return &payment, nil
}

func (r *Repository) FindOpenPaymentForOrder(ctx context.Context, orderID uuid.UUID) (*models.Payment, error) {
	var payment models.Payment
	err := r.conn(ctx).
		Where("order_id = ? AND status IN ?", orderID,
			[]string{models.PaymentPending, models.PaymentRequiresAction}).
		Order("created_at DESC").First(&payment).Error
	if err != nil {
		return nil, err
	}
	return &payment, nil
}

func (r *Repository) FindPaidPaymentForOrder(ctx context.Context, orderID uuid.UUID) (*models.Payment, error) {
	var payment models.Payment
	err := r.conn(ctx).Where("order_id = ? AND status = ?", orderID, models.PaymentPaid).
		First(&payment).Error
	if err != nil {
		return nil, err
	}
	return &payment, nil
}

func (r *Repository) CreatePaymentEvent(ctx context.Context, event *models.PaymentEvent) error {
	return r.conn(ctx).Create(event).Error
}

func (r *Repository) ListPaymentEvents(ctx context.Context, paymentID uuid.UUID) ([]models.PaymentEvent, error) {
	var events []models.PaymentEvent
	err := r.conn(ctx).Where("payment_id = ?", paymentID).Order("created_at").Find(&events).Error
	return events, err
}
