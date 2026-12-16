// Package repositories centralizes all GORM database access. Every query in
// this package uses GORM's ORM API; no handwritten SQL is used.
package repositories

import (
	"context"
	"time"

	"gorm.io/gorm"

	"github.com/travelista/backend/internal/models"
)

// Repository is the data-access layer. WithTx returns a copy bound to a
// transaction so services can reuse the same methods inside a transaction.
type Repository struct {
	db *gorm.DB
}

func New(db *gorm.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) WithTx(tx *gorm.DB) *Repository {
	return &Repository{db: tx}
}

func (r *Repository) conn(ctx context.Context) *gorm.DB {
	return r.db.WithContext(ctx)
}

// activeBookingQuery matches inventory still owned by a booking: confirmed
// rows always own it, held rows only until their checkout deadline passes.
func activeBookingQuery(db *gorm.DB, now time.Time) *gorm.DB {
	return db.Where(
		"status = ? OR (status = ? AND (expires_at IS NULL OR expires_at > ?))",
		models.BookingConfirmed,
		models.BookingHeld,
		now,
	)
}
