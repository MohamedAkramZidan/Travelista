# Travelista backend

Go (Fiber + GORM) API for the Travelista travel booking system, backed by a
three-node CockroachDB cluster and Keycloak.

```
frontend (React) ──HTTP/JSON──▶ backend (Fiber) ──▶ CockroachDB (3 nodes)
                                      │
                                      └──▶ Keycloak (OIDC)
```

## Quick start

```bash
cp .env.example .env          # fill in the Keycloak secrets
make crdb-up                  # 3-node CockroachDB + migrations
make backend-run              # http://localhost:8000
make frontend-dev             # http://localhost:5173
```

Or run everything in containers (CockroachDB, Keycloak, PostgreSQL, API,
frontend):

```bash
make stack-up
```

Keycloak must contain the realm and clients the backend expects. The Ansible
role in `ansible/roles/keycloak` provisions them (`travelista-realm`,
`travelista-client`, `travelista-admin-client`).

## Configuration

All settings come from the environment; `.env.example` documents every variable
and contains placeholders only. The process refuses to start when a required
value is missing. `cmd/api` also reads `./.env` or `../.env` for local runs
(`make backend-run` and `go run ./cmd/api`); real environment variables always
take precedence. The listen port is `API_PORT`, falling back to `API_HOST_PORT`,
then `8080`, so the compose mapping and a local run agree.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | CockroachDB DSN. Comma-separated hosts form the failover list |
| `DATABASE_POOL_*` | Pool size, connection lifetime, idle time, health check |
| `DATABASE_MAX_RETRIES`, `DATABASE_RETRY_*` | Transaction retry budget and backoff |
| `KEYCLOAK_URL`, `KEYCLOAK_REALM` | Realm endpoint |
| `KEYCLOAK_CLIENT_ID`, `KEYCLOAK_CLIENT_SECRET` | Confidential client used for password/refresh grants |
| `KEYCLOAK_ADMIN_MODE` | `password` (master admin) or `service_account` |
| `KEYCLOAK_ADMIN_USERNAME`, `KEYCLOAK_ADMIN_PASSWORD` | Credentials for admin-mode `password` |
| `KEYCLOAK_ADMIN_CLIENT_ID`, `KEYCLOAK_ADMIN_CLIENT_SECRET` | Client for admin-mode `service_account` |
| `KEYCLOAK_AUDIENCE` | Audience expected in access tokens |
| `PAYMENT_WEBHOOK_SECRET` | HMAC key for the simulated provider callbacks |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins |
| `RATE_LIMIT_AUTH_PER_MINUTE` | Login/registration limit per IP |

Production additionally requires a TLS `DATABASE_URL` (`sslmode=require`,
`verify-ca` or `verify-full`).

## Database and migrations

The schema lives in `database/migrations` and is applied by explicit SQL, never
by GORM `AutoMigrate`:

| File | Contents |
| --- | --- |
| `0001_init.sql` | Base schema (users, orders, payments, catalogue, bookings) |
| `0002_identity_and_booking_hardening.sql` | `keycloak_user_id`, profile columns, `travel_documents`, order currency, idempotency operation, catalogue metadata, room counts |
| `0003_seed_catalog.sql` | Idempotent airports, flights, seats, hotels and rooms |

`make crdb-up` starts the cluster and runs `crdb-init`, which applies the files in
order. Re-running it is safe.

## CockroachDB cluster

`docker-compose.yml` defines `crdb-1`, `crdb-2`, `crdb-3` and a `crdb-init` job.
The nodes join into one cluster; verify with:

```bash
docker exec travelista-crdb-1 cockroach node status --insecure --host=localhost:26257
```

The backend connects through the host list
`localhost:26257,localhost:26258,localhost:26259` (three mapped ports), so no
single node is a fixed dependency. In Kubernetes the same DSN can point at the
CockroachDB service; the Helm deployment is deferred.

## Authentication

Keycloak owns identity and passwords. `internal/auth` is the only place that
talks to Keycloak:

| Operation | Endpoint | Keycloak call |
| --- | --- | --- |
| Register | `POST /api/v1/auth/register` | admin API `POST /users`, then password grant |
| Login | `POST /api/v1/auth/login` | password grant |
| Refresh | `POST /api/v1/auth/refresh` | refresh-token grant |
| Logout | `POST /api/v1/auth/logout` | token revocation |
| Change password | `POST /api/v1/auth/change-password` | verify old password, admin reset |
| Reset password | `POST /api/v1/auth/reset-password` | admin `execute-actions-email` (needs SMTP) |

Access tokens are validated locally against the realm JWKS (cached). The
application user is mapped by the Keycloak `sub`, stored as
`users.keycloak_user_id`; the internal UUID stays the primary key so every
foreign key is unchanged. No endpoint trusts a user id from the request body.

`KEYCLOAK_ADMIN_MODE=password` uses the master administrator (this is what the
local Keycloak 26.8 build accepts). `service_account` uses the
`travelista-admin-client` client credentials instead.

## API

Every response uses one envelope; `meta` is `null` unless the endpoint is
paginated. No endpoint returns 204 or an empty body.

```json
{
  "isSuccess": true,
  "statusCode": 200,
  "data": {},
  "message": "Flights loaded",
  "meta": { "page": 1, "limit": 10, "total": 100, "totalPages": 10 }
}
```

Errors put a machine-readable object in `data`:

```json
{
  "isSuccess": false,
  "statusCode": 422,
  "data": { "error": { "code": "validation_failed", "message": "..." },
            "errors": [{ "code": "invalid_email", "message": "...", "field": "email" }] },
  "message": "Validation failed",
  "meta": null
}
```

### Endpoints

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/healthz`, `/readyz` | – | Liveness / readiness |
| POST | `/api/v1/auth/register` | – | Creates the Keycloak user and the application row |
| POST | `/api/v1/auth/login` | – | Returns access + refresh tokens |
| POST | `/api/v1/auth/refresh` | – | New token set |
| POST | `/api/v1/auth/logout` | – | Revokes the refresh token |
| POST | `/api/v1/auth/change-password` | bearer | Verifies the current password |
| POST | `/api/v1/auth/reset-password` | – | Sends the reset email (503 without SMTP) |
| GET/PATCH | `/api/v1/me` | bearer | Profile |
| GET/POST | `/api/v1/me/documents` | bearer | Travel documents |
| DELETE | `/api/v1/me/documents/{id}` | bearer | |
| GET | `/api/v1/me/sessions` | bearer | Keycloak sessions |
| GET | `/api/v1/airports` | – | Airport list |
| GET | `/api/v1/flights` | – | `origin`, `destination`, `departure_date`, `airline`, `max_price`, `sort`, `page`, `limit` |
| GET | `/api/v1/flights/{id}` | – | Details |
| GET | `/api/v1/flights/{id}/seats` | – | Seat map with availability |
| GET | `/api/v1/hotels` | – | `city`, `country`, `min_stars`, `max_price`, `sort`, pagination |
| GET | `/api/v1/hotels/{id}` | – | Details + rooms |
| GET | `/api/v1/hotels/{id}/rooms` | – | `check_in`, `check_out`, `guests` availability |
| POST | `/api/v1/orders` | bearer + `Idempotency-Key` | Holds seats/rooms for 15 minutes |
| GET | `/api/v1/orders`, `/orders/{id}` | bearer | |
| POST | `/api/v1/orders/{id}/cancel` | bearer | Cancels bookings and refunds |
| POST | `/api/v1/orders/{id}/payments` | bearer + `Idempotency-Key` | Creates the simulated payment |
| GET | `/api/v1/payments/{id}` | bearer | |
| POST | `/api/v1/payments/{id}/confirm` | bearer | Simulated confirmation |
| GET | `/api/v1/payments/{id}/events` | bearer | Audit trail |
| POST | `/api/v1/payments/webhook` | HMAC | Provider callback |
| GET | `/api/v1/bookings` | bearer | `tab=upcoming\|completed\|cancelled` |
| GET | `/api/v1/bookings/{id}` | bearer | |
| POST | `/api/v1/bookings/{id}/cancel` | bearer | |

Example order:

```bash
curl -X POST http://localhost:8000/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{"currency":"USD","items":[
        {"type":"flight","flight_seat_id":"<uuid>",
         "passenger":{"full_name":"Ada Lovelace","date_of_birth":"1990-01-01","nationality":"EG"}}]}'
```

## Transaction retries

`internal/database.TxManager.Do` wraps a whole transaction. It retries only
CockroachDB serialization failures (`SQLSTATE 40001` and `40003`), with
exponential backoff plus jitter, a bounded number of attempts
(`DATABASE_MAX_RETRIES`), and respect for the request context. Any other error
is returned immediately. A non-retryable failure is never retried.

## Idempotency

`POST /orders` and `POST /orders/{id}/payments` require an `Idempotency-Key`
header. Inside the same transaction, the key is claimed with
`INSERT ... ON CONFLICT DO NOTHING`:

* same key and same body → the stored response is replayed (same order/payment);
* same key and a different body → `409 idempotency_key_reuse`;
* a concurrent duplicate → the second transaction waits on the row and then
  replays, or returns `409 request_in_progress`;
* a failed transaction rolls the claim back, so retrying with a corrected body
  is possible.

Requests are fingerprinted with SHA-256 of the raw body.

## Booking consistency

* A flight seat is protected by the partial unique index
  `flight_bookings_active_seat_uq`; a duplicate insert becomes `409 seat_taken`.
* A room booking locks its `rooms` row with `SELECT ... FOR UPDATE`, sums the
  active overlapping bookings and rejects the request when
  `booked + requested > total_rooms` (`409 room_unavailable`).
* Held bookings release inventory when `expires_at` passes; availability
  queries always filter on `status IN ('held','confirmed') AND expires_at > now()`.
* Paying confirms the order and its bookings in one transaction; the partial
  unique index `payments_one_paid_per_order_uq` prevents a second paid payment.

## Payments (simulated)

No real gateway and no card data. `POST /orders/{id}/payments` creates a
`pending` payment with a mock provider token. `POST /payments/{id}/confirm`
applies `paid`/`failed`. The webhook endpoint accepts
`{"payment_id": "...", "status": "paid|failed"}` signed with
`X-Signature: hex(HMAC-SHA256(body, PAYMENT_WEBHOOK_SECRET))`. Duplicate or
out-of-order callbacks are acknowledged with `{"duplicate": true}` and never
apply a transition twice; the `payment_events` table records every change.

## Connection failover

pgx receives the full host list. If a node goes away the driver opens a
connection to another host; a transaction that fails on a dead connection is
retried only when the error is a serialization failure - network errors surface
to the client as a 500/503 so a non-idempotent payment call is never retried
blindly.

Locally verified by stopping `crdb-1` while the API was serving traffic:
`GET /api/v1/flights` kept returning 200.

## Tests

```bash
make backend-test              # unit + integration (needs crdb-up)
make backend-test-integration  # verbose CockroachDB tests
make frontend-typecheck
```

The integration suite (`backend/internal/api/integration_test.go`,
`backend/internal/database/retry_test.go`) runs against the real cluster and
covers: envelope shape and pagination, idempotent order creation and replay,
concurrent seat booking (exactly one winner), room inventory limits, payment
confirmation and duplicate webhooks, booking cancellation with refund, profile
and document CRUD, retry classification/backoff/cancellation, a genuine
CockroachDB serialization failure (`40001`) restarted by `TxManager`, confirmed
bookings keeping their inventory after the hold window, expired holds releasing
a seat, and connection failure at startup.

### Verification status

Verified on the local three-node cluster (CockroachDB v24.3.0):

* `go build ./...`, `go vet ./...`, and the full `go test -count=1 ./...` suite
  (with `TEST_DATABASE_URL`) pass; the tests clean up their own rows.
* `0001`-`0003` apply cleanly and a second run is a no-op (`INSERT 0 0`).
* `/healthz`, `/readyz`, airports, flights, seats, hotels and room
  availability return the documented envelopes against real data.
* Stopping `crdb-1` while the API served traffic kept `GET /api/v1/flights` at
  200 for all ten requests; the node rejoined afterwards.
* A real Keycloak realm token validates against the realm JWKS and issuer, and
  the `travelista-client` audience mapper is present. Registration, login and
  the authenticated order/payment flows were exercised against the integration
  test identity provider; they were **not** exercised with a real user in the
  shared Keycloak realm because that would create a user there.

## Limitations

* Social sign-in (Google/Apple) needs identity brokering in Keycloak; the
  frontend reports that it is not configured instead of faking a session.
* Password reset email requires SMTP in Keycloak; without it the API returns
  `503` with an explanation.
* `KEYCLOAK_ADMIN_MODE=password` uses the master administrator because the local
  Keycloak 26.8 build rejected realm service-account tokens on the admin API.
* Helm deployment of CockroachDB is deferred; the DSN is already a host list, so
  a Kubernetes service can replace the compose hosts without code changes.
