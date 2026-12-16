package idempotency

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/travelista/backend/internal/database"
	"github.com/travelista/backend/internal/models"
	"github.com/travelista/backend/internal/response"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	ErrKeyReuse   = errors.New("idempotency key reused with a different request")
	ErrInProgress = errors.New("request with this key is in progress")
)

const TTL = 24 * time.Hour

type Outcome struct {
	Status   int
	Body     json.RawMessage
	Replayed bool
}

func Run(
	ctx context.Context,
	txm *database.TxManager,
	userID uuid.UUID,
	key, operation, requestHash string,
	fn func(*gorm.DB) (*response.Body, error),
) (*Outcome, error) {
	var outcome Outcome

	err := txm.Do(ctx, func(tx *gorm.DB) error {
		record := models.IdempotencyKey{
			UserID:      userID,
			Key:         key,
			RequestHash: requestHash,
			Operation:   operation,
			Status:      models.IdemProcessing,
			ExpiresAt:   time.Now().Add(TTL),
		}

		result := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&record)
		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected == 0 {
			var existing models.IdempotencyKey

			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				Where("user_id = ? AND idempotency_key = ?", userID, key).
				First(&existing).Error; err != nil {
				return err
			}

			if existing.RequestHash != requestHash || existing.Operation != operation {
				return ErrKeyReuse
			}

			if existing.Status != models.IdemCompleted {
				return ErrInProgress
			}

			outcome = Outcome{
				Status:   valueOrZero(existing.ResponseStatus),
				Body:     existing.ResponseBody,
				Replayed: true,
			}
			return nil
		}

		body, err := fn(tx)
		if err != nil {
			return err
		}

		raw, err := json.Marshal(body)
		if err != nil {
			return err
		}

		if err := tx.Model(&record).Updates(map[string]any{
			"status":          models.IdemCompleted,
			"response_status": body.StatusCode,
			"response_body":   raw,
		}).Error; err != nil {
			return err
		}

		outcome = Outcome{
			Status: body.StatusCode,
			Body:   raw,
		}
		return nil
	})

	if err != nil {
		markFailed(ctx, txm.DB, userID, key)
		return nil, err
	}

	return &outcome, nil
}

func valueOrZero(value *int) int {
	if value == nil {
		return 0
	}
	return *value
}

func markFailed(ctx context.Context, db *gorm.DB, userID uuid.UUID, key string) {
	db.WithContext(ctx).
		Model(&models.IdempotencyKey{}).
		Where("user_id = ? AND idempotency_key = ? AND status = ?",
			userID, key, models.IdemProcessing).
		Update("status", models.IdemFailed)
}

func Hash(raw []byte) string {
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:])
}
