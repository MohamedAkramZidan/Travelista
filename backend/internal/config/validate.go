package config

import (
	"fmt"
	"strings"
)

// Validates required settings.
func (c *Config) validate() error {
	var missing []string

	if c.Database.URL == "" {
		missing = append(missing, "DATABASE_URL")
	}

	if c.Keycloak.URL == "" {
		missing = append(missing, "KEYCLOAK_URL")
	}

	if c.Keycloak.ClientSecret == "" {
		missing = append(missing, "KEYCLOAK_CLIENT_SECRET")
	}

	switch c.Keycloak.AdminMode {
	case "service_account":
		if c.Keycloak.AdminClientSecret == "" {
			missing = append(missing, "KEYCLOAK_ADMIN_CLIENT_SECRET")
		}
	case "password":
		if c.Keycloak.AdminPassword == "" {
			missing = append(missing, "KEYCLOAK_ADMIN_PASSWORD")
		}
	default:
		return fmt.Errorf("invalid KEYCLOAK_ADMIN_MODE")
	}

	if c.Payment.WebhookSecret == "" {
		missing = append(missing, "PAYMENT_WEBHOOK_SECRET")
	}

	if len(missing) > 0 {
		return fmt.Errorf(
			"missing required configuration: %s (see .env.example)",
			strings.Join(missing, ", "),
		)
	}

	if c.Database.MinConns > c.Database.MaxConns {
		return fmt.Errorf("minimum database connections cannot exceed maximum")
	}

	if c.Payment.Provider != "mock" {
		return fmt.Errorf("unsupported payment provider: %q", c.Payment.Provider)
	}

	if c.IsProduction() && strings.Contains(c.Database.URL, "sslmode=disable") {
		return fmt.Errorf("production requires database TLS")
	}

	return nil
}

func (c *Config) IsProduction() bool {
	return c.Environment == "production"
}
