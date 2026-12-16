package middleware

import (
	"time"

	"github.com/gofiber/fiber/v2"

	"github.com/travelista/backend/internal/response"
)

// Recover converts a panic into the shared error envelope.
func Recover(c *fiber.Ctx) (err error) {
	defer func() {
		if r := recover(); r != nil {
			err = response.InternalServerError(c, "An unexpected error occurred.")
		}
	}()
	return c.Next()
}

func CORS(origins []string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		origin := c.Get(fiber.HeaderOrigin)
		for _, allowed := range origins {
			if allowed == "*" || allowed == origin {
				c.Set(fiber.HeaderAccessControlAllowOrigin, origin)
				c.Set(fiber.HeaderAccessControlAllowCredentials, "true")
				c.Set(fiber.HeaderAccessControlAllowHeaders, "Authorization,Content-Type,Idempotency-Key")
				c.Set(fiber.HeaderAccessControlAllowMethods, "GET,POST,PATCH,DELETE,OPTIONS")
				c.Set(fiber.HeaderVary, fiber.HeaderOrigin)
				break
			}
		}
		if c.Method() == fiber.MethodOptions {
			return response.OK(c, nil, "CORS preflight accepted")
		}
		return c.Next()
	}
}

// RateLimiter for the authentication endpoints of a single instance.
func RateLimiter(perMinute int) fiber.Handler {
	if perMinute <= 0 {
		return func(c *fiber.Ctx) error { return c.Next() }
	}
	type window struct {
		start time.Time
		count int
	}
	windows := make(map[string]*window)
	return func(c *fiber.Ctx) error {
		ip := c.IP()
		now := time.Now()
		w, ok := windows[ip]
		if !ok || now.Sub(w.start) > time.Minute {
			w = &window{start: now}
			windows[ip] = w
		}
		if len(windows) > 10000 {
			windows = make(map[string]*window)
		}
		w.count++
		if w.count > perMinute {
			return response.TooManyRequests(c, "Too many attempts. Try again in a minute.")
		}
		return c.Next()
	}
}
