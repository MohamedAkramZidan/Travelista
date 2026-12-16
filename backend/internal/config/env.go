package config

import (
	"bufio"
	"os"
	"strconv"
	"strings"
	"time"
)

// LoadDotEnv reads simple KEY=VALUE files (the first existing path wins) and
// sets variables that are not already present in the environment. It exists so
// `go run ./cmd/api` behaves like the documented `make backend-run`; real
// deployments keep supplying plain environment variables.
func LoadDotEnv(paths ...string) error {
	for _, path := range paths {
		file, err := os.Open(path)
		if err != nil {
			continue
		}
		defer file.Close()

		scanner := bufio.NewScanner(file)
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			line = strings.TrimPrefix(line, "export ")
			key, value, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			key = strings.TrimSpace(key)
			value = strings.TrimSpace(value)
			if key == "" {
				continue
			}
			if len(value) >= 2 {
				if (value[0] == '"' && value[len(value)-1] == '"') ||
					(value[0] == '\'' && value[len(value)-1] == '\'') {
					value = value[1 : len(value)-1]
				}
			}
			if os.Getenv(key) == "" {
				_ = os.Setenv(key, value)
			}
		}
		return scanner.Err()
	}
	return nil
}

// Reads a string environment variable.
func env(key, fallback string) string {
	value := strings.TrimSpace(os.Getenv(key))

	if value == "" {
		return fallback
	}

	return value
}

// Reads an integer environment variable.
func envInt(key string, fallback int) int {
	value, err := strconv.Atoi(env(key, ""))
	if err != nil {
		return fallback
	}

	return value
}

// Reads a duration environment variable.
func envDuration(key string, fallback time.Duration) time.Duration {
	value, err := time.ParseDuration(env(key, ""))
	if err != nil {
		return fallback
	}

	return value
}

// Splits a comma-separated list.
func splitList(raw string) []string {
	var result []string

	for _, value := range strings.Split(raw, ",") {
		value = strings.TrimSpace(value)

		if value != "" {
			result = append(result, value)
		}
	}

	return result
}
