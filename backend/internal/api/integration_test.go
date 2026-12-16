package api_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestPublicEnvelopeAndPagination(t *testing.T) {
	h := newHarness(t)

	_, env := h.do(http.MethodGet, "/api/v1/flights?limit=2", nil, "", "")
	if !env.IsSuccess || env.Meta == nil || len(env.Data) == 0 {
		t.Fatalf("unexpected flights envelope: %+v", env)
	}
	if env.Meta.TotalPages != (env.Meta.Total+1)/2 {
		t.Fatalf("totalPages mismatch: %+v", env.Meta)
	}
	if len(env.Data) == 0 {
		t.Fatal("flights data must not be empty")
	}

	// Unknown route still returns the envelope, never an empty body.
	resp, env := h.do(http.MethodGet, "/api/v1/nope", nil, "", "")
	if resp.StatusCode != http.StatusNotFound || env.IsSuccess || env.Message == "" {
		t.Fatalf("unexpected 404 envelope: %+v", env)
	}
}

func TestOrderIdempotency(t *testing.T) {
	h := newHarness(t)
	_, _, token := h.newUser()
	seat := h.freeSeat()
	body := flightOrderBody(seat)
	key := uuid.NewString()

	resp1, env1 := h.do(http.MethodPost, "/api/v1/orders", body, token, key)
	if resp1.StatusCode != http.StatusCreated {
		t.Fatalf("first order: %d %s", resp1.StatusCode, env1.Message)
	}

	// Same key and body: the stored response is replayed, no second order.
	resp2, env2 := h.do(http.MethodPost, "/api/v1/orders", body, token, key)
	if resp2.StatusCode != http.StatusCreated {
		t.Fatalf("replay: %d", resp2.StatusCode)
	}
	var first, second struct {
		OrderID     uuid.UUID `json:"order_id"`
		TotalAmount float64   `json:"total_amount"`
		Currency    string    `json:"currency"`
	}
	_ = json.Unmarshal(env1.Data, &first)
	_ = json.Unmarshal(env2.Data, &second)
	if first.TotalAmount <= 0 {
		t.Fatalf("created order returned total_amount %v", first.TotalAmount)
	}
	if first.Currency == "" {
		t.Fatal("created order returned an empty currency")
	}
	if first.OrderID != second.OrderID {
		t.Fatalf("replay returned a different order: %s vs %s", first.OrderID, second.OrderID)
	}

	var count int64
	h.db.Raw("SELECT count(*) FROM orders WHERE order_id = ?", first.OrderID).Scan(&count)
	if count != 1 {
		t.Fatalf("expected one order, found %d", count)
	}

	// Same key, different body: rejected.
	otherBody := flightOrderBody(h.freeSeat())
	resp3, env3 := h.do(http.MethodPost, "/api/v1/orders", otherBody, token, key)
	if resp3.StatusCode != http.StatusConflict {
		t.Fatalf("key reuse: %d %s", resp3.StatusCode, env3.Message)
	}
}

func TestConcurrentSeatBooking(t *testing.T) {
	h := newHarness(t)
	seat := h.freeSeat()
	body := flightOrderBody(seat)

	_, _, tokenA := h.newUser()
	_, _, tokenB := h.newUser()

	var successes, conflicts int32
	var wg sync.WaitGroup
	for _, token := range []string{tokenA, tokenB} {
		wg.Add(1)
		go func(tk string) {
			defer wg.Done()
			resp, _ := h.do(http.MethodPost, "/api/v1/orders", body, tk, uuid.NewString())
			switch resp.StatusCode {
			case http.StatusCreated:
				atomic.AddInt32(&successes, 1)
			case http.StatusConflict:
				atomic.AddInt32(&conflicts, 1)
			}
		}(token)
	}
	wg.Wait()

	if successes != 1 || conflicts != 1 {
		t.Fatalf("expected exactly one booking to win, got %d success / %d conflict", successes, conflicts)
	}
}

func TestConcurrentRoomBookingRespectsInventory(t *testing.T) {
	h := newHarness(t)
	roomID := uuid.MustParse("44444444-4444-4444-8444-444444444406") // total_rooms = 2
	start := time.Now().AddDate(2, 0, 0).Format("2006-01-02")
	end := time.Now().AddDate(2, 0, 2).Format("2006-01-02")

	var successes, conflicts int32
	var wg sync.WaitGroup
	for i := 0; i < 3; i++ {
		_, _, token := h.newUser()
		wg.Add(1)
		go func(tk string) {
			defer wg.Done()
			body := map[string]any{
				"currency": "USD",
				"items": []map[string]any{{
					"type": "hotel", "room_id": roomID.String(),
					"check_in": start, "check_out": end, "guests": 2, "rooms": 1,
				}},
			}
			resp, _ := h.do(http.MethodPost, "/api/v1/orders", body, tk, uuid.NewString())
			switch resp.StatusCode {
			case http.StatusCreated:
				atomic.AddInt32(&successes, 1)
			case http.StatusConflict:
				atomic.AddInt32(&conflicts, 1)
			}
		}(token)
	}
	wg.Wait()

	if successes != 2 || conflicts != 1 {
		t.Fatalf("expected 2 rooms booked and 1 rejected, got %d/%d", successes, conflicts)
	}
}

func TestPaymentFlowAndWebhookIdempotency(t *testing.T) {
	h := newHarness(t)
	_, _, token := h.newUser()
	seat := h.freeSeat()

	_, created := h.do(http.MethodPost, "/api/v1/orders", flightOrderBody(seat), token, uuid.NewString())
	var order struct {
		OrderID uuid.UUID `json:"order_id"`
	}
	_ = json.Unmarshal(created.Data, &order)

	payKey := uuid.NewString()
	resp, paymentEnv := h.do(http.MethodPost, "/api/v1/orders/"+order.OrderID.String()+"/payments", map[string]any{}, token, payKey)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("create payment: %d %s", resp.StatusCode, paymentEnv.Message)
	}
	var payment struct {
		PaymentID uuid.UUID `json:"payment_id"`
		Status    string    `json:"status"`
	}
	_ = json.Unmarshal(paymentEnv.Data, &payment)

	// Replaying the payment key returns the same payment.
	_, replayEnv := h.do(http.MethodPost, "/api/v1/orders/"+order.OrderID.String()+"/payments", map[string]any{}, token, payKey)
	var replay struct {
		PaymentID uuid.UUID `json:"payment_id"`
	}
	_ = json.Unmarshal(replayEnv.Data, &replay)
	if replay.PaymentID != payment.PaymentID {
		t.Fatalf("payment replay created a second payment")
	}

	// Confirm, then confirm again: no new event.
	resp, _ = h.do(http.MethodPost, "/api/v1/payments/"+payment.PaymentID.String()+"/confirm", map[string]any{"outcome": "paid"}, token, "")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("confirm: %d", resp.StatusCode)
	}
	h.do(http.MethodPost, "/api/v1/payments/"+payment.PaymentID.String()+"/confirm", map[string]any{"outcome": "paid"}, token, "")

	var events int64
	h.db.Raw("SELECT count(*) FROM payment_events WHERE payment_id = ?", payment.PaymentID).Scan(&events)
	if events != 2 { // pending + paid, the duplicate confirm adds nothing
		t.Fatalf("expected 2 payment events, got %d", events)
	}

	var orderStatus string
	h.db.Raw("SELECT status::string FROM orders WHERE order_id = ?", order.OrderID).Scan(&orderStatus)
	if orderStatus != "confirmed" {
		t.Fatalf("order status = %q, want confirmed", orderStatus)
	}

	// Duplicate webhook: acknowledged, nothing changes.
	body, _ := json.Marshal(map[string]string{"payment_id": payment.PaymentID.String(), "status": "paid", "event_id": "evt-1"})
	req := httptest.NewRequest(http.MethodPost, "/api/v1/payments/webhook", bytes.NewReader(body))
	req.Header.Set("X-Signature", sign(body, "itest-webhook-secret"))
	respWh, err := h.app.Test(req)
	if err != nil || respWh.StatusCode != http.StatusOK {
		t.Fatalf("duplicate webhook: %v / %d", err, respWh.StatusCode)
	}
	var whEnv envelope
	_ = json.NewDecoder(respWh.Body).Decode(&whEnv)
	var whData map[string]bool
	_ = json.Unmarshal(whEnv.Data, &whData)
	if !whData["duplicate"] {
		t.Fatalf("expected duplicate=true, got %s", whEnv.Data)
	}

	// Invalid signature is rejected.
	bad := httptest.NewRequest(http.MethodPost, "/api/v1/payments/webhook", bytes.NewReader(body))
	bad.Header.Set("X-Signature", "deadbeef")
	respBad, _ := h.app.Test(bad)
	if respBad.StatusCode != http.StatusUnauthorized {
		t.Fatalf("bad signature: got %d, want 401", respBad.StatusCode)
	}
}

func TestBookingListAndCancelRefunds(t *testing.T) {
	h := newHarness(t)
	_, _, token := h.newUser()
	seat := h.freeSeat()
	_, created := h.do(http.MethodPost, "/api/v1/orders", flightOrderBody(seat), token, uuid.NewString())
	var order struct {
		OrderID uuid.UUID `json:"order_id"`
		Items   []struct {
			FlightBookingID uuid.UUID `json:"flight_booking_id"`
		} `json:"items"`
	}
	_ = json.Unmarshal(created.Data, &order)
	if len(order.Items) != 1 {
		t.Fatalf("expected one item, got %d", len(order.Items))
	}

	_, payEnv := h.do(http.MethodPost, "/api/v1/orders/"+order.OrderID.String()+"/payments", nil, token, uuid.NewString())
	var payment struct {
		PaymentID uuid.UUID `json:"payment_id"`
	}
	_ = json.Unmarshal(payEnv.Data, &payment)
	h.do(http.MethodPost, "/api/v1/payments/"+payment.PaymentID.String()+"/confirm", map[string]any{"outcome": "paid"}, token, "")

	_, listEnv := h.do(http.MethodGet, "/api/v1/bookings?tab=upcoming", nil, token, "")
	var bookings []struct {
		ID       uuid.UUID `json:"id"`
		Category string    `json:"category"`
		Tab      string    `json:"tab"`
	}
	_ = json.Unmarshal(listEnv.Data, &bookings)
	if len(bookings) != 1 || bookings[0].Tab != "upcoming" {
		t.Fatalf("unexpected bookings: %s", listEnv.Data)
	}

	resp, cancelEnv := h.do(http.MethodPost, "/api/v1/bookings/"+order.Items[0].FlightBookingID.String()+"/cancel", nil, token, "")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("cancel: %d %s", resp.StatusCode, cancelEnv.Message)
	}

	var paymentStatus, orderStatus string
	h.db.Raw("SELECT status::string FROM payments WHERE payment_id = ?", payment.PaymentID).Scan(&paymentStatus)
	h.db.Raw("SELECT status::string FROM orders WHERE order_id = ?", order.OrderID).Scan(&orderStatus)
	if paymentStatus != "refunded" || orderStatus != "cancelled" {
		t.Fatalf("after cancel: payment=%s order=%s", paymentStatus, orderStatus)
	}
}

func TestProfileAndDocuments(t *testing.T) {
	h := newHarness(t)
	_, _, token := h.newUser()

	resp, env := h.do(http.MethodGet, "/api/v1/me", nil, token, "")
	if resp.StatusCode != http.StatusOK || !env.IsSuccess {
		t.Fatalf("profile: %d %s", resp.StatusCode, env.Message)
	}

	resp, _ = h.do(http.MethodPatch, "/api/v1/me", map[string]any{
		"fullName": "Updated Traveler", "phone": "+20 100 000 0000", "city": "Alexandria",
	}, token, "")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("update profile: %d", resp.StatusCode)
	}

	resp, docEnv := h.do(http.MethodPost, "/api/v1/me/documents", map[string]any{
		"documentType": "Passport", "documentNumber": "A1234567", "issuingCountry": "EG",
		"issueDate": "2020-01-01", "expiryDate": "2030-01-01", "isPrimary": true,
	}, token, "")
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("create document: %d %s", resp.StatusCode, docEnv.Message)
	}
	var doc struct {
		ID uuid.UUID `json:"id"`
	}
	_ = json.Unmarshal(docEnv.Data, &doc)

	resp, _ = h.do(http.MethodDelete, "/api/v1/me/documents/"+doc.ID.String(), nil, token, "")
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("delete document: %d", resp.StatusCode)
	}
}

func TestUnauthenticatedAndValidation(t *testing.T) {
	h := newHarness(t)

	resp, env := h.do(http.MethodGet, "/api/v1/me", nil, "", "")
	if resp.StatusCode != http.StatusUnauthorized || env.IsSuccess {
		t.Fatalf("unauthenticated: %d", resp.StatusCode)
	}

	_, _, token := h.newUser()
	resp, env = h.do(http.MethodPost, "/api/v1/orders", map[string]any{"items": []any{}}, token, uuid.NewString())
	if resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("empty order: %d %s", resp.StatusCode, env.Message)
	}

	// Missing idempotency key is a 400 with the envelope.
	resp, _ = h.do(http.MethodPost, "/api/v1/orders", flightOrderBody(h.freeSeat()), token, "")
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("missing key: %d", resp.StatusCode)
	}
}

func TestConfirmedBookingKeepsSeatAfterHoldExpiry(t *testing.T) {
	h := newHarness(t)
	_, _, token := h.newUser()
	seat := h.freeSeat()

	_, created := h.do(http.MethodPost, "/api/v1/orders", flightOrderBody(seat), token, uuid.NewString())
	var order struct {
		OrderID uuid.UUID `json:"order_id"`
		Items   []struct {
			FlightBookingID uuid.UUID `json:"flight_booking_id"`
		} `json:"items"`
	}
	_ = json.Unmarshal(created.Data, &order)
	if len(order.Items) != 1 {
		t.Fatalf("expected one booking, got %s", created.Data)
	}

	_, payEnv := h.do(http.MethodPost, "/api/v1/orders/"+order.OrderID.String()+"/payments", nil, token, uuid.NewString())
	var payment struct {
		PaymentID uuid.UUID `json:"payment_id"`
	}
	_ = json.Unmarshal(payEnv.Data, &payment)
	if resp, env := h.do(http.MethodPost, "/api/v1/payments/"+payment.PaymentID.String()+"/confirm",
		map[string]any{"outcome": "paid"}, token, ""); resp.StatusCode != http.StatusOK {
		t.Fatalf("confirm: %d %s", resp.StatusCode, env.Message)
	}

	var cleared bool
	if err := h.db.Raw("SELECT expires_at IS NULL FROM flight_bookings WHERE flight_booking_id = ?",
		order.Items[0].FlightBookingID).Scan(&cleared).Error; err != nil {
		t.Fatalf("read booking: %v", err)
	}
	if !cleared {
		t.Fatal("a paid booking must not keep the checkout expiry")
	}

	// Simulate an old row written before the expiry cleanup.
	if err := h.db.Exec("UPDATE flight_bookings SET expires_at = now() - interval '1 hour' WHERE flight_booking_id = ?",
		order.Items[0].FlightBookingID).Error; err != nil {
		t.Fatalf("age booking: %v", err)
	}

	var seatRow struct {
		FlightID uuid.UUID `gorm:"column:flight_id"`
	}
	if err := h.db.Raw("SELECT flight_id FROM flight_seats WHERE flight_seat_id = ?", seat).Scan(&seatRow).Error; err != nil {
		t.Fatalf("read seat flight: %v", err)
	}
	seatsResp, seatsEnv := h.do(http.MethodGet, "/api/v1/flights/"+seatRow.FlightID.String()+"/seats", nil, "", "")
	if seatsResp.StatusCode != http.StatusOK {
		t.Fatalf("seat map: %d %s", seatsResp.StatusCode, seatsEnv.Message)
	}
	var seats []struct {
		FlightSeatID uuid.UUID `json:"flight_seat_id"`
		Status       string    `json:"status"`
	}
	_ = json.Unmarshal(seatsEnv.Data, &seats)
	found := false
	for _, s := range seats {
		if s.FlightSeatID == seat {
			found = true
			if s.Status != "occupied" {
				t.Fatalf("confirmed seat shown as %q after the hold window", s.Status)
			}
		}
	}
	if !found {
		t.Fatal("seat missing from the seat map")
	}

	// A second traveller must not be able to take the confirmed seat.
	_, _, otherToken := h.newUser()
	resp, _ := h.do(http.MethodPost, "/api/v1/orders", flightOrderBody(seat), otherToken, uuid.NewString())
	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("double booking a confirmed seat: got %d, want 409", resp.StatusCode)
	}
}

func TestExpiredHoldReleasesTheSeat(t *testing.T) {
	h := newHarness(t)
	_, _, token := h.newUser()
	seat := h.freeSeat()

	_, created := h.do(http.MethodPost, "/api/v1/orders", flightOrderBody(seat), token, uuid.NewString())
	var order struct {
		OrderID uuid.UUID `json:"order_id"`
		Items   []struct {
			FlightBookingID uuid.UUID `json:"flight_booking_id"`
		} `json:"items"`
	}
	_ = json.Unmarshal(created.Data, &order)
	if err := h.db.Exec("UPDATE flight_bookings SET expires_at = now() - interval '1 minute' WHERE flight_booking_id = ?",
		order.Items[0].FlightBookingID).Error; err != nil {
		t.Fatalf("expire hold: %v", err)
	}

	// Another traveller can buy it; the stale held row is marked expired.
	_, _, otherToken := h.newUser()
	resp, env := h.do(http.MethodPost, "/api/v1/orders", flightOrderBody(seat), otherToken, uuid.NewString())
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("booking an expired hold: %d %s", resp.StatusCode, env.Message)
	}

	var status string
	h.db.Raw("SELECT status::string FROM flight_bookings WHERE flight_booking_id = ?", order.Items[0].FlightBookingID).Scan(&status)
	if status != "expired" {
		t.Fatalf("stale hold status = %q, want expired", status)
	}
}
