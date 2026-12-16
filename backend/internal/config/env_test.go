package config_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/travelista/backend/internal/config"
)

func TestLoadDotEnv(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, ".env")
	content := "# comment\n" +
		"export TRAVELISTA_TEST_PLAIN=from-file\n" +
		"TRAVELISTA_TEST_QUOTED=\"quoted value\"\n" +
		"TRAVELISTA_TEST_EXISTING=file-value\n" +
		"NOT_A_PAIR\n"
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatalf("write: %v", err)
	}

	t.Setenv("TRAVELISTA_TEST_PLAIN", "")
	t.Setenv("TRAVELISTA_TEST_QUOTED", "")
	t.Setenv("TRAVELISTA_TEST_EXISTING", "environment-value")

	if err := config.LoadDotEnv(path); err != nil {
		t.Fatalf("load: %v", err)
	}
	if got := os.Getenv("TRAVELISTA_TEST_PLAIN"); got != "from-file" {
		t.Fatalf("plain = %q", got)
	}
	if got := os.Getenv("TRAVELISTA_TEST_QUOTED"); got != "quoted value" {
		t.Fatalf("quoted = %q", got)
	}
	// An exported variable always wins over the file.
	if got := os.Getenv("TRAVELISTA_TEST_EXISTING"); got != "environment-value" {
		t.Fatalf("existing = %q", got)
	}
}

func TestLoadDotEnvMissingFileIsIgnored(t *testing.T) {
	if err := config.LoadDotEnv(filepath.Join(t.TempDir(), "missing.env")); err != nil {
		t.Fatalf("missing file should be ignored, got %v", err)
	}
}
