package response_test

import (
	"encoding/json"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/response"
)

func do(t *testing.T, handler fiber.Handler) response.Body {
	t.Helper()
	app := fiber.New()
	app.Get("/", handler)
	req := httptest.NewRequest("GET", "/", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	var body response.Body
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if resp.StatusCode != body.StatusCode {
		t.Fatalf("statusCode %d does not match HTTP status %d", body.StatusCode, resp.StatusCode)
	}
	return body
}

func TestOKEnvelope(t *testing.T) {
	body := do(t, func(c *fiber.Ctx) error {
		return response.OK(c, fiber.Map{"id": 1}, "done")
	})
	if !body.IsSuccess || body.Message != "done" || body.Meta != nil {
		t.Fatalf("unexpected envelope: %+v", body)
	}
	if body.Data == nil {
		t.Fatal("data must be present")
	}
}

func TestNotFound(t *testing.T) {
	body := do(t, func(c *fiber.Ctx) error { return response.NotFound(c, "missing") })
	if body.IsSuccess || body.StatusCode != 404 {
		t.Fatalf("unexpected envelope: %+v", body)
	}
	if body.Data == nil {
		t.Fatal("error data must be present, not null")
	}
}

func TestValidationError(t *testing.T) {
	body := do(t, func(c *fiber.Ctx) error {
		return response.ValidationError(c, []response.APIError{{Code: "x", Message: "y", Field: "z"}})
	})
	if body.StatusCode != 422 || body.IsSuccess {
		t.Fatalf("unexpected envelope: %+v", body)
	}
	raw, _ := json.Marshal(body.Data)
	var payload struct {
		Errors []response.APIError `json:"errors"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil || len(payload.Errors) != 1 {
		t.Fatalf("expected one field error, got %s", raw)
	}
}

func TestMetaTotalPages(t *testing.T) {
	cases := []struct{ total, limit, want int }{
		{0, 10, 0}, {1, 10, 1}, {10, 10, 1}, {11, 10, 2}, {100, 10, 10},
	}
	for _, tc := range cases {
		meta := response.NewMeta(1, tc.limit, tc.total)
		if meta.TotalPages != tc.want {
			t.Fatalf("total=%d limit=%d: got %d pages, want %d", tc.total, tc.limit, meta.TotalPages, tc.want)
		}
	}
}
