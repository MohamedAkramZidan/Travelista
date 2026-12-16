package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/travelista/backend/internal/api"
	"github.com/travelista/backend/internal/auth"
	"github.com/travelista/backend/internal/config"
	"github.com/travelista/backend/internal/database"
)

func main() {
	// Local development keeps settings in the repository .env. Existing
	// environment variables always win, and a missing file is not an error.
	_ = config.LoadDotEnv(".env", "../.env")

	// Load configuration.
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("configuration error: %v", err)
	}

	// Connect to database.
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	db, err := database.Open(ctx, cfg.Database)
	if err != nil {
		log.Fatalf("database error: %v", err)
	}

	// Initialize dependencies and API.
	txManager := database.NewTxManager(db, cfg.Database)
	keycloak := auth.NewService(cfg.Keycloak)
	app := api.New(cfg, db, txManager, keycloak).Router()

	// Start server.
	go func() {
		log.Printf("Travelista API listening on :%d", cfg.Port)

		if err := app.Listen(":" + strconv.Itoa(cfg.Port)); err != nil {
			log.Printf("server error: %v", err)
		}
	}()

	// Wait for shutdown signal.
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	log.Println("Shutting down...")

	// Stop server gracefully.
	shutdownCtx, cancelShutdown := context.WithTimeout(
		context.Background(),
		cfg.ShutdownTimeout,
	)
	defer cancelShutdown()

	if err := app.ShutdownWithContext(shutdownCtx); err != nil {
		log.Printf("shutdown error: %v", err)
	}

	// Close database.
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.Close()
	}

	log.Println("Server stopped")
}
