package database

import (
	"context"
	"fmt"
	"math/rand"
	"time"

	"github.com/travelista/backend/internal/config"
	"gorm.io/gorm"
)

type TxManager struct {
	DB         *gorm.DB
	MaxRetries int
	BaseDelay  time.Duration
	MaxDelay   time.Duration
}

func NewTxManager(db *gorm.DB, cfg config.Database) *TxManager {
	return &TxManager{
		DB:         db,
		MaxRetries: cfg.MaxRetries,
		BaseDelay:  cfg.BaseDelay,
		MaxDelay:   cfg.MaxDelay,
	}
}

// Runs a transaction and retries if the error is retryable.
func (m *TxManager) Do(ctx context.Context, fn func(tx *gorm.DB) error) error {
	retries := m.MaxRetries
	if retries < 0 {
		retries = 0
	}

	for attempt := 0; attempt <= retries; attempt++ {
		if err := ctx.Err(); err != nil {
			return err
		}

		err := m.DB.WithContext(ctx).Transaction(fn)
		if err == nil {
			return nil
		}

		if !IsRetryable(err) {
			return err
		}

		if attempt == retries {
			return fmt.Errorf("transaction retries exhausted: %w", err)
		}

		timer := time.NewTimer(m.calcDelay(attempt))

		select {
		case <-ctx.Done():
			timer.Stop()
			return ctx.Err()
		case <-timer.C:
		}
	}

	return nil
}

// Calculates the delay before the next retry.
func (m *TxManager) calcDelay(attempt int) time.Duration {
	delay := m.BaseDelay
	if delay <= 0 {
		delay = 20 * time.Millisecond
	}

	delay *= time.Duration(1 << attempt)

	if m.MaxDelay > 0 && delay > m.MaxDelay {
		delay = m.MaxDelay
	}

	// random delay time before retries.
	return time.Duration(rand.Int63n(int64(delay)) + int64(delay)/2)
}
