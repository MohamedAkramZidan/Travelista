package config

import (
	"strings"
	"time"
)

type Config struct {
	Environment     string
	LogLevel        string
	Port            int
	ReadTimeout     time.Duration
	WriteTimeout    time.Duration
	IdleTimeout     time.Duration
	ShutdownTimeout time.Duration
	CORSOrigins     []string
	AuthRateLimit   int

	Database Database
	Keycloak Keycloak
	Payment  Payment
}

type Database struct {
	URL             string
	ConnectTimeout  time.Duration
	MaxConns        int32
	MinConns        int32
	MaxConnLifetime time.Duration
	MaxConnIdleTime time.Duration
	HealthCheck     time.Duration
	MaxRetries      int
	BaseDelay       time.Duration
	MaxDelay        time.Duration
}

type Keycloak struct {
	URL               string
	Realm             string
	ClientID          string
	ClientSecret      string
	AdminClientID     string
	AdminClientSecret string
	Audience          string
	AdminEmail        string
	AdminMode         string
	AdminUsername     string
	AdminPassword     string
}

type Payment struct {
	Provider      string
	WebhookSecret string
	CheckoutTTL   time.Duration
}

// Load reads all application settings.
func Load() (*Config, error) {
	cfg := &Config{
		Environment: env("ENVIRONMENT", "local"),
		LogLevel:    strings.ToUpper(env("LOG_LEVEL", "INFO")),
		// API_HOST_PORT is the port docker compose publishes on the host; a
		// local `go run` uses the same value, while the container sets API_PORT.
		Port:            envInt("API_PORT", envInt("API_HOST_PORT", 8080)),
		ReadTimeout:     envDuration("SERVER_READ_TIMEOUT", 15*time.Second),
		WriteTimeout:    envDuration("SERVER_WRITE_TIMEOUT", 15*time.Second),
		IdleTimeout:     envDuration("SERVER_IDLE_TIMEOUT", 60*time.Second),
		ShutdownTimeout: envDuration("SHUTDOWN_TIMEOUT", 10*time.Second),
		CORSOrigins:     splitList(env("CORS_ALLOWED_ORIGINS", "http://localhost:5173")),
		AuthRateLimit:   envInt("RATE_LIMIT_AUTH_PER_MINUTE", 20),
	}

	cfg.Database = Database{
		URL:             env("DATABASE_URL", ""),
		ConnectTimeout:  envDuration("DATABASE_CONNECT_TIMEOUT", 10*time.Second),
		MaxConns:        int32(envInt("DATABASE_POOL_MAX_CONNS", 20)),
		MinConns:        int32(envInt("DATABASE_POOL_MIN_CONNS", 2)),
		MaxConnLifetime: envDuration("DATABASE_POOL_MAX_CONN_LIFETIME", 30*time.Minute),
		MaxConnIdleTime: envDuration("DATABASE_POOL_MAX_CONN_IDLE_TIME", 5*time.Minute),
		HealthCheck:     envDuration("DATABASE_POOL_HEALTH_CHECK_PERIOD", time.Minute),
		MaxRetries:      envInt("DATABASE_MAX_RETRIES", 4),
		BaseDelay:       envDuration("DATABASE_RETRY_BASE_DELAY", 20*time.Millisecond),
		MaxDelay:        envDuration("DATABASE_RETRY_MAX_DELAY", time.Second),
	}

	cfg.Keycloak = Keycloak{
		URL:               strings.TrimRight(env("KEYCLOAK_URL", ""), "/"),
		Realm:             env("KEYCLOAK_REALM", "travelista-realm"),
		ClientID:          env("KEYCLOAK_CLIENT_ID", "travelista-client"),
		ClientSecret:      env("KEYCLOAK_CLIENT_SECRET", ""),
		AdminClientID:     env("KEYCLOAK_ADMIN_CLIENT_ID", "travelista-admin-client"),
		AdminClientSecret: env("KEYCLOAK_ADMIN_CLIENT_SECRET", ""),
		Audience:          env("KEYCLOAK_AUDIENCE", "travelista-app"),
		AdminEmail:        env("KEYCLOAK_ADMIN_EMAIL", "admin@travelista.local"),
		AdminMode:         env("KEYCLOAK_ADMIN_MODE", "password"),
		AdminUsername:     env("KEYCLOAK_ADMIN_USERNAME", "admin"),
		AdminPassword:     env("KEYCLOAK_ADMIN_PASSWORD", ""),
	}

	cfg.Payment = Payment{
		Provider:      env("PAYMENT_PROVIDER", "mock"),
		WebhookSecret: env("PAYMENT_WEBHOOK_SECRET", ""),
		CheckoutTTL:   envDuration("PAYMENT_CHECKOUT_TTL", 15*time.Minute),
	}

	if err := cfg.validate(); err != nil {
		return nil, err
	}

	return cfg, nil
}
