package services

import (
	"context"
	"strings"

	"github.com/google/uuid"

	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/repositories"
)

func recordEvent(
	ctx context.Context,
	repo *repositories.Repository,
	paymentID uuid.UUID,
	oldStatus *string,
	newStatus, source string,
) error {
	return repo.CreatePaymentEvent(ctx, &models.PaymentEvent{
		ID:        uuid.New(),
		PaymentID: paymentID,
		OldStatus: oldStatus,
		NewStatus: newStatus,
		Source:    source,
	})
}

func optional(value string) *string {
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		return nil
	}
	return &trimmed
}

func deref(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}
