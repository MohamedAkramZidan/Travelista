# Travelista

Travelista is a full-stack travel booking application. Users can search flights and hotels, create accounts, hold seats or rooms during checkout, pay through a simulated provider, manage bookings, and maintain profile/travel-document information.

It consists of:

- **React + Vite SPA** served by **nginx**
- **Go API** built with **Fiber + GORM**
- **CockroachDB** as the application database
- **Keycloak** for identity and authentication, backed by **PostgreSQL**

---

## Table of contents

1. [Architecture](#architecture)
2. [Features and user flows](#features-and-user-flows)
3. [Technology stack](#technology-stack)
4. [Project structure](#project-structure)
5. [Quick start](#quick-start)
6. [Configuration and secrets](#configuration-and-secrets)
7. [Database and migrations](#database-and-migrations)
8. [Database model (ERD)](#database-model-erd)
9. [Distributed database concepts](#distributed-database-concepts)
10. [API overview](#api-overview)
11. [Testing and verification](#testing-and-verification)
12. [Limitations and notes](#limitations-and-notes)

---

## Architecture

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                              User / Browser                              │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    │ HTTP
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ Frontend SPA (React + Vite)                                               │
│ Local dev: Vite on :5173  |  Docker/K8s: nginx static build on :8080     │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    │ /api/v1/... JSON
                                    │ Authorization: Bearer <JWT>
                                    │ Idempotency-Key: <uuid> (order/payment)
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ Go API (Fiber)                                                           │
│ handlers -> services -> repositories -> GORM/pgx -> CockroachDB          │
│                                                                          │
│  TxManager: retries serialization failures (40001/40003)                 │
│  Idempotency: replays safe responses for repeated requests               │
│  Auth: validates JWTs locally via Keycloak JWKS                          │
└───────────────┬──────────────────────────────────────┬───────────────────┘
                │ SQL (PostgreSQL wire protocol)        │ OIDC / Admin API
                ▼                                      ▼
┌──────────────────────────────┐       ┌────────────────────────────────────┐
│ CockroachDB                  │       │ Keycloak                           │
│ Application data + inventory │       │ Realm: travelista-realm             │
│ + payments + idempotency     │       │ Users, roles, clients, sessions    │
└──────────────────────────────┘       └───────────────────┬────────────────┘
                                                           │ JDBC
                                                           ▼
                                               ┌────────────────────────┐
                                               │ PostgreSQL             │
                                               │ Keycloak database only │
                                               └────────────────────────┘
```

**Important separation:** CockroachDB stores Travelista’s application data. PostgreSQL is used only by Keycloak. They are separate databases with separate credentials.

### Main components

| Component | Responsibility |
| --- | --- |
| Frontend | React SPA; routes for home, flights, hotels, checkout, login/signup, bookings, and account pages |
| Backend API | Business logic, validation, JWT validation, inventory, orders, payments, bookings |
| CockroachDB | Application database and source of truth for orders, payments, and inventory |
| Keycloak | User identity, passwords, login, refresh tokens, sessions |
| Keycloak PostgreSQL | Persistence for Keycloak only |
| Traefik | HTTP-only ingress routing in Kubernetes (`travelista.local`) |

---

## Features and user flows

- **Catalogue:** browse airports, flights with seat availability, hotels, and rooms with date-based availability.
- **Authentication:** sign-up, login, token refresh, logout, password change, password-reset request, and active sessions.
- **Flight checkout:** select a seat → passenger details → hold order → create payment → confirm payment → booking confirmed.
- **Hotel checkout:** select room/dates/guests → hold inventory → create payment → confirm payment → booking confirmed.
- **Holds and expiry:** unpaid orders hold seats/rooms until `expires_at`. Expired holds release inventory; confirmed bookings keep it.
- **Bookings:** list by `upcoming`, `completed`, or `cancelled`; cancel bookings; cancellation refunds a paid order.
- **Account:** profile details, emergency contact, travel documents (passport/national ID, one primary document per type rule).
- **Payments:** simulated provider with HMAC-signed webhook callbacks and an audit trail in `payment_events`.

---

## Technology stack

| Area | Tools |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, React Router |
| Backend | Go 1.24, Fiber, GORM, pgx, JWT |
| Application DB | CockroachDB (PostgreSQL wire-compatible, distributed SQL) |
| Identity | Keycloak + PostgreSQL |
| Local orchestration | Docker Compose (`docker-compose.local.yml`, plus legacy 3-node `docker-compose.yml`) |
| Kubernetes | Minikube, Traefik, plain manifests, Helm for infrastructure/CockroachDB |
| Validation | Go tests, frontend build/typecheck, Helm lint/template |

---

## Project structure

```text
.
├── backend/                     # Go API
│   ├── cmd/api/main.go          # entry point
│   └── internal/
│       ├── api/                 # router and integration tests
│       ├── auth/                # Keycloak OIDC/admin client
│       ├── config/              # env loading and validation
│       ├── database/            # connection, TxManager retry, SQLSTATE helpers
│       ├── idempotency/         # Idempotency-Key transaction wrapper
│       ├── handlers/            # HTTP handlers
│       ├── services/            # business logic (orders, payments, bookings…)
│       ├── repositories/        # GORM data access
│       ├── middleware/         # auth, CORS, rate limiting
│       └── models/              # GORM table mappings/status constants
├── database/migrations/         # 0001–0003 SQL migrations (source of truth for schema)
├── frontend/                    # React/Vite app + nginx production config
├── deploy/kubernetes/           # plain manifests, Helm charts, validation scripts
├── docker-compose.local.yml     # dedicated single-node complete local stack
├── docker-compose.yml           # legacy 3-node CockroachDB local stack
├── docs/                        # infrastructure and backend deep-dive docs
├── Makefile                     # local/Kubernetes/test commands
└── .env.example                 # safe variable names/placeholders only
```

---

## Quick start

### Option A — Complete local stack with Docker Compose (recommended)

This runs **CockroachDB, migrations, Keycloak, Keycloak PostgreSQL, API, and nginx frontend** together. It does not use Kubernetes.

1. Ensure a local `.env` exists (already present in a configured workspace; on a fresh checkout copy `.env.example` → `.env` and fill placeholders safely).
2. Start the stack:

```bash
docker compose -f docker-compose.local.yml up -d --build
```

3. Check status and logs:

```bash
docker compose -f docker-compose.local.yml ps -a
docker compose -f docker-compose.local.yml logs -f api keycloak-init cockroachdb-init
```

Expected:
- `cockroachdb`, `postgres`, `api`, `frontend`: `Up … (healthy)`
- `keycloak`: `Up`
- `cockroachdb-init`, `keycloak-init`: exit `0`

4. Open the app:

| Service | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 (`/healthz`, `/readyz`, `/api/v1/...`) |
| Keycloak | http://localhost:8180 (`/admin/`) |
| CockroachDB UI | http://localhost:8090 |
| CockroachDB SQL | `localhost:26257` (database `travelista`, user `root`, insecure local mode) |
| Keycloak PostgreSQL | `127.0.0.1:5432` |

Useful commands:

```bash
# Re-run migrations idempotently
docker compose -f docker-compose.local.yml run --rm cockroachdb-init

# SQL shell inside CockroachDB
docker exec -it travelista-local-cockroachdb \
  cockroach sql --insecure --host=cockroachdb:26257 --database=travelista

# Stop containers but preserve named volumes
docker compose -f docker-compose.local.yml stop
docker compose -f docker-compose.local.yml down
```

> **Never use `docker compose down -v` for the local stack.** That deletes the named CockroachDB/PostgreSQL volumes and your local data.

Makefile shortcuts: `make local-up`, `make local-ps`, `make local-logs`, `make local-init`, `make local-crdb-sql`, `make local-down`.

The backend inside Compose connects using:

```text
postgresql://root@cockroachdb:26257/travelista?sslmode=disable
```

---

### Option B — Kubernetes / Minikube

Kubernetes uses the existing Traefik ingress controller over plain HTTP. The app is exposed on:

- Frontend/API: **`http://travelista.local/`** (`/api` goes to the Go API)
- Keycloak: `http://keycloak.local/`
- Traefik dashboard: `http://traefik.local/dashboard/`

For the current local Minikube setup:

```bash
# In another terminal (needs sudo for tunnel/network)
minikube tunnel

# Add hostname once to /etc/hosts
echo "10.111.117.181 travelista.local" | sudo tee -a /etc/hosts
```

Typical deployment commands (from repository root):

```bash
make infra-namespaces
make k8s-secrets                 # sync real env values into Kubernetes Secrets safely
make deploy-all                  # Traefik + PostgreSQL + Keycloak
make cockroachdb-operator-deploy
make cockroachdb-operator-wait
make cockroachdb-deploy
make cockroachdb-wait
make cockroachdb-init
make frontend-deploy
make backend-deploy
```

The current Kubernetes CockroachDB release is configured as a **single local node**; the same chart supports more nodes when resources are available.

---

### Option C — Local development without Compose

```bash
cp .env.example .env              # placeholders only; put local values in ignored .env
make crdb-up                      # legacy 3-node CockroachDB + migration init container
make backend-run                  # API on http://localhost:8000
make frontend-dev                 # Vite UI on http://localhost:5173
```

`make backend-run` loads `./.env` or `../.env`; real environment variables always take precedence.

---

## Configuration and secrets

All configuration comes from environment variables. `.env.example` contains variable names and safe placeholders only. Real secret values must stay in the ignored `.env` / Kubernetes Secrets and must never be committed.

### Required backend variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | CockroachDB DSN; comma-separated hosts form the failover list |
| `KEYCLOAK_URL` | Keycloak base URL |
| `KEYCLOAK_REALM` | Realm name (default `travelista-realm`) |
| `KEYCLOAK_CLIENT_ID` / `KEYCLOAK_CLIENT_SECRET` | OIDC client for login/refresh grants |
| `KEYCLOAK_ADMIN_MODE` | `password` (master admin) or `service_account` |
| `KEYCLOAK_ADMIN_USERNAME` / `KEYCLOAK_ADMIN_PASSWORD` | Admin credentials in `password` mode |
| `KEYCLOAK_ADMIN_CLIENT_ID` / `KEYCLOAK_ADMIN_CLIENT_SECRET` | Admin client credentials in `service_account` mode |
| `KEYCLOAK_AUDIENCE` | Expected token audience (default `travelista-app`) |
| `PAYMENT_PROVIDER` | Currently `mock` |
| `PAYMENT_WEBHOOK_SECRET` | HMAC secret for simulated payment callbacks |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed browser origins |

### Optional tuning variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `API_PORT` / `API_HOST_PORT` | `8000` / `8080` fallback | Listen/host port |
| `SERVER_READ_TIMEOUT`, `SERVER_WRITE_TIMEOUT`, `SERVER_IDLE_TIMEOUT`, `SHUTDOWN_TIMEOUT` | `15s`, `15s`, `60s`, `10s` | HTTP server timeouts |
| `DATABASE_CONNECT_TIMEOUT` | `10s` | Initial DB connect/ping timeout |
| `DATABASE_POOL_MAX_CONNS`, `DATABASE_POOL_MIN_CONNS` | `20`, `2` | Connection pool bounds |
| `DATABASE_POOL_MAX_CONN_LIFETIME`, `DATABASE_POOL_MAX_CONN_IDLE_TIME`, `DATABASE_POOL_HEALTH_CHECK_PERIOD` | `30m`, `5m`, `1m` | Pool lifecycle |
| `DATABASE_MAX_RETRIES`, `DATABASE_RETRY_BASE_DELAY`, `DATABASE_RETRY_MAX_DELAY` | `4`, `20ms`, `1s` | Transaction retry behavior |
| `PAYMENT_CHECKOUT_TTL` | `15m` | How long a checkout hold lasts |
| `RATE_LIMIT_AUTH_PER_MINUTE` | `20` | Login/register rate limit |

### Frontend and deployment variables

- Local frontend: `FRONTEND_HOST_PORT=5173`, `VITE_API_BASE_URL=http://localhost:8000`
- Kubernetes SPA: built with empty `VITE_API_BASE_URL` so it calls `/api/v1/...` on its own origin (`http://travelista.local`).
- Kubernetes in-cluster endpoints: `K8S_KEYCLOAK_URL=http://keycloak.infra.svc.cluster.local`, `K8S_API_DATABASE_URL=postgresql://root@travelista-crdb.travelista.svc.cluster.local:26257/travelista?sslmode=disable`
- Kubernetes workflow defaults: `INFRA_NAMESPACE`, `TRAVELISTA_NAMESPACE`, `INFRA_CONTEXT`, `CRDB_OPERATOR_NAMESPACE`, `CRDB_NAMESPACE`, release names, etc. (see `.env.example` and `docs/infrastructure.md`).

**Never put real secrets in tracked files.** Secrets are injected into Kubernetes with:

```bash
make infra-secrets     # PostgreSQL + Keycloak admin secrets from env
make backend-secret    # travelista-backend-secret from env
make k8s-secrets       # all of the above
```

---

## Database and migrations

The schema is **explicit SQL** in `database/migrations/`. The backend never runs `AutoMigrate` against the schema.

| File | What it does |
| --- | --- |
| `0001_init.sql` | Base tables: users, orders, payments, payment events, idempotency keys, airports, flights, seats, passengers, flight/hotel bookings, hotels, rooms, room bookings, enums, indexes |
| `0002_identity_and_booking_hardening.sql` | Links users to Keycloak subject, removes password storage, adds profile/document fields, catalogue metadata, order currency, idempotency operation, room counts |
| `0003_seed_catalog.sql` | Idempotent seed: 8 airports, 5 flights, 120 seats, 4 hotels, 7 rooms |

Apply with Docker Compose automatically (service `cockroachdb-init`), Kubernetes with `make cockroachdb-init`, or manually in order:

```bash
for file in database/migrations/*.sql; do
  cockroach sql --url "$DATABASE_URL" -f "$file"
done
```

Re-running migrations is safe: they use `IF NOT EXISTS` / `ON CONFLICT DO NOTHING` and do not duplicate seed rows.

### Database initialization notes

- CockroachDB runs in insecure mode for local development (`sslmode=disable`, `--insecure`), TLS disabled for the local Minikube chart.
- CockroachDB must be healthy before the init job runs; Compose/Kubernetes dependencies enforce the order.
- Existing data volumes are preserved; use `down` without `-v` to stop.

---

## Database model (ERD)

Mermaid ER diagram (GitHub-compatible). The migration SQL remains the exact source of truth for every column/index/check.

```mermaid
erDiagram
    users {
        uuid id PK
        uuid keycloak_user_id
        string full_name
        string email
        timestamptz email_verified_at
        string phone
        date date_of_birth
        string nationality
        string country_of_residence
        string city
        string emergency_contact_name
        string emergency_contact_phone
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    travel_documents {
        uuid document_id PK
        uuid user_id
        string document_type
        string document_number
        string issuing_country
        date issue_date
        date expiry_date
        bool is_primary
        timestamptz created_at
    }

    orders {
        uuid order_id PK
        uuid user_id
        string status
        decimal total_amount
        string currency
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }

    payments {
        uuid payment_id PK
        uuid order_id
        uuid user_id
        string provider
        string provider_payment_id
        decimal amount
        string currency
        string status
        timestamptz paid_at
        timestamptz created_at
        timestamptz updated_at
    }

    payment_events {
        uuid payment_event_id PK
        uuid payment_id
        string old_status
        string new_status
        string source
        jsonb metadata
        timestamptz created_at
    }

    idempotency_keys {
        uuid user_id PK
        string idempotency_key PK
        string request_hash
        string operation
        string status
        uuid order_id
        uuid payment_id
        int response_status
        jsonb response_body
        timestamptz created_at
        timestamptz expires_at
    }

    airports {
        string iata_code PK
        string name
        string city
        string country
        string timezone
    }

    flights {
        uuid flight_id PK
        string airline
        string flight_number
        int total_seats
        string origin
        string destination
        timestamptz departure_time
        timestamptz arrival_time
        string aircraft
        int stops
        timestamptz created_at
    }

    flight_seats {
        uuid flight_seat_id PK
        uuid flight_id
        string seat_number
        string cabin_class
        decimal price
        string currency
    }

    passengers {
        uuid passenger_id PK
        uuid user_id
        string full_name
        date date_of_birth
        string nationality
        string document_type
        string document_number
        timestamptz created_at
    }

    flight_bookings {
        uuid flight_booking_id PK
        uuid order_id
        uuid flight_seat_id
        uuid passenger_id
        string status
        decimal price_paid
        string currency
        timestamptz expires_at
        timestamptz cancelled_at
        timestamptz created_at
    }

    hotels {
        uuid hotel_id PK
        string name
        string street
        string city
        string country
        int star_rating
        string neighbourhood
        string property_type
        decimal review_score
        int review_count
        string image_src
        string image_alt
        jsonb facilities
        bool free_cancellation
    }

    rooms {
        uuid room_id PK
        uuid hotel_id
        string name
        string room_type
        int capacity
        decimal price_per_night
        int total_rooms
        string currency
    }

    room_bookings {
        uuid room_booking_id PK
        uuid order_id
        uuid room_id
        string status
        date start_date
        date end_date
        int guests
        int rooms
        decimal total_price
        string currency
        timestamptz expires_at
        timestamptz cancelled_at
        timestamptz created_at
    }

    users ||--o{ travel_documents : has
    users ||--o{ orders : places
    users ||--o{ passengers : creates
    users ||--o{ payments : pays
    users ||--o{ idempotency_keys : owns
    orders ||--o{ flight_bookings : contains
    orders ||--o{ room_bookings : contains
    orders ||--o{ payments : paid_by
    orders ||--o{ idempotency_keys : references
    payments ||--o{ payment_events : records
    payments ||--o{ idempotency_keys : references
    airports ||--o{ flights : origin
    airports ||--o{ flights : destination
    flights ||--o{ flight_seats : has
    flight_seats ||--o{ flight_bookings : reserves
    passengers ||--o{ flight_bookings : travels_on
    hotels ||--o{ rooms : has
    rooms ||--o{ room_bookings : reserves
```

### Entity groups

| Group | Tables | Why they exist |
| --- | --- | --- |
| Identity/account | `users`, `travel_documents` | App profile linked to Keycloak subject; passwords live in Keycloak, never in app DB |
| Catalogue | `airports`, `flights`, `flight_seats`, `hotels`, `rooms` | Searchable travel inventory |
| Checkout/orders | `orders`, `passengers`, `flight_bookings`, `room_bookings` | Holds, confirmations, cancellations, expiry |
| Payments | `payments`, `payment_events` | Simulated payment state and immutable audit transitions |
| Coordination | `idempotency_keys` | Safe retries/replays for duplicate client sends |

### Enums and important constraints

- **Enums:** `order_status` (`pending`, `confirmed`, `cancelled`, `expired`), `payment_status` (`pending`, `requires_action`, `paid`, `failed`, `refunded`), `booking_status` (`held`, `confirmed`, `cancelled`, `expired`), `idempotency_status` (`processing`, `completed`, `failed`).
- **Users:** case-insensitive unique email via `users_email_lower_uq`; unique `keycloak_user_id`; travel documents one primary per user via partial unique index; check type/date constraints.
- **Orders:** `total_amount >= 0`; composite `(order_id, user_id)` unique enables payment FK binding to the owner.
- **Payments:** amounts positive; unique `(provider, provider_payment_id)`; **one paid payment per order** via partial unique index `payments_one_paid_per_order_uq`.
- **Flight inventory:** unique `(flight_id, seat_number)`; **one active (held or confirmed) booking per seat** via partial unique index `flight_bookings_active_seat_uq`.
- **Room inventory:** `capacity > 0`, `price_per_night >= 0`, date range check, `rooms > 0`; active bookings counted against `rooms.total_rooms`.
- **Catalogue checks:** flight arrival after departure; origin ≠ destination; unique flight number/departure; unique hotel name/city/street; unique room name per hotel.

### Booking states

```mermaid
stateDiagram-v2
    [*] --> held: create order / hold inventory
    held --> confirmed: payment paid
    held --> expired: expires_at passes
    held --> cancelled: user cancels
    confirmed --> cancelled: user cancels booking/order
```

Expired/cancelled holds no longer count as active inventory. A paid confirmation clears `expires_at` so the booking keeps its seat/room forever until cancelled.

---

## Distributed database concepts

Travelista is built around CockroachDB’s distributed SQL semantics. The three important behaviors are implemented in code and covered by tests.

| Concern | Handled? | Where |
| --- | --- | --- |
| Retry failed serialization transactions | Yes | `backend/internal/database/transactions.go`, `errors.go` |
| Idempotent sends (safe retries) | Yes | `backend/internal/idempotency/idempotency.go`, order/payment services |
| Connection failover | Yes (pgx host-list fallback) | `DATABASE_URL` host list + `internal/database/database.go`; regression test added |

### 1. Retry on failed serialization (`40001` / `40003`)

CockroachDB uses **SERIALIZABLE** isolation by default. Two concurrent transactions that conflict can produce a retryable serialization failure (`SQLSTATE 40001`, “restart transaction”) or `40003`.

`TxManager.Do` wraps a complete transaction and re-runs it only for retryable errors:

- Recognized retryable codes: **`40001`** and **`40003`**.
- Backoff: exponential (`base * 2^attempt`) capped at `DATABASE_RETRY_MAX_DELAY`, with randomization/jitter; default `20ms` base, `1s` max.
- Attempts: `1 + DATABASE_MAX_RETRIES` (default 5 total attempts).
- Respects request context/deadline; if canceled, it stops immediately.
- Non-retryable errors (unique violation `23505`, FK violation `23503`, validation, etc.) return immediately.
- When retries are exhausted: returns `transaction retries exhausted: <error>`.

```mermaid
sequenceDiagram
    participant API as Go API TxManager
    participant DB as CockroachDB

    API->>DB: BEGIN; read/update stock; insert order/bookings; COMMIT
    DB-->>API: 40001 serialization failure
    API->>API: context still valid? sleep backoff + jitter
    API->>DB: re-run the complete transaction closure
    DB-->>API: COMMIT OK
```

Why this is safe: the transaction closure uses a **transaction-bound repository** (`repo.WithTx(tx)`). When CockroachDB aborts the transaction, all partial writes are rolled back; the retry starts from a fresh transaction.

Where it is used:

- Order creation (`OrderService.CreateOrder` via `idempotency.Run` → `TxManager.Do`)
- Payment creation/confirmation and webhook outcome (`PaymentService`)
- Order/booking cancellation and refund transitions
- Creating a primary travel document (clears old primary + inserts new in one transaction)

Tests:

- `TestTxManagerRetriesOnlySerializationFailures` — retries 40001, does not retry 23505, exhausts after configured attempts.
- `TestTxManagerRetriesARealSerializationFailure` — produces a genuine CockroachDB 40001 and verifies restart succeeds.
- `TestTxManagerHonoursContextCancellation` — no retry after cancellation.
- `TestIsRetryable` — 40001/40003 classification.

### 2. Idempotent sends

Network timeouts and client retries can cause the same checkout request to be sent twice. Travelista makes the important write endpoints safe with an **`Idempotency-Key`** header.

Required on:

- `POST /api/v1/orders`
- `POST /api/v1/orders/{id}/payments`

The key is scoped to the authenticated user (`PRIMARY KEY (user_id, idempotency_key)`). The backend computes a SHA-256 fingerprint of the raw request body and records `operation` (`create_order` / `create_payment`).

Inside one transaction:

1. Claim the key with `INSERT ... ON CONFLICT DO NOTHING` in status `processing`.
2. If inserted successfully: run the business transaction, then store `completed`, HTTP status, and JSON response body.
3. If the key already exists: lock the row with `SELECT ... FOR UPDATE`:
   - Same operation + same body + completed → **replay the stored response** (same order/payment, no duplicate writes).
   - Same key with different body/operation → **`409 idempotency_key_reuse`**.
   - Same key still processing by a concurrent request → **`409 request_in_progress`**.
4. If the transaction fails/rolls back, the claim is rolled back too, so a later corrected retry is not permanently blocked.

```mermaid
sequenceDiagram
    participant Client
    participant API as Go API
    participant DB as CockroachDB

    Client->>API: POST /api/v1/orders (Idempotency-Key K, body B)
    API->>DB: BEGIN; INSERT idempotency_keys(K, hash(B), processing) ON CONFLICT DO NOTHING
    alt first request
        API->>DB: reserve inventory; insert order + bookings
        API->>DB: UPDATE idempotency_keys SET completed, status, body
        API-->>Client: 201 created
    else retry with same body
        API->>DB: SELECT ... FOR UPDATE existing key
        API-->>Client: replay same 201 response (no duplicate order)
    else same key, different body
        API-->>Client: 409 idempotency_key_reuse
    end
```

Client behavior: the frontend generates a new UUID `Idempotency-Key` for each order/payment submission in `frontend/src/lib/checkout.ts` and sends it with the request. If the HTTP request fails and the client retries with the same key/body, it gets the original result.

Other idempotent/deduplicated operations:

- Payment confirmation is status-based idempotent: confirming an already-paid payment returns the same state without a second event.
- Payment webhook is HMAC-verified and idempotent: duplicate/out-of-order callbacks are acknowledged with `{"duplicate": true}` and do not apply the transition twice; `payment_events` records each actual state change.
- Order/booking cancellation checks current state and returns success when already cancelled.

Tests:

- `TestOrderIdempotency` — same key/body replays same order; same key/different body returns 409.
- `TestPaymentFlowAndWebhookIdempotency` — duplicate payment create replays same payment; duplicate confirm/webhook does not create duplicate events.

### 3. Connection failover

`DATABASE_URL` accepts a comma-separated CockroachDB host list. The backend uses pgx via GORM (`gorm.io/driver/postgres`); pgx parses the host list into a primary address plus `FallbackConfig` entries:

```text
postgresql://root@host1:26257,host2:26257,host3:26257/travelista?sslmode=disable
```

```mermaid
sequenceDiagram
    participant API as Go API pgx pool
    participant H1 as CockroachDB host1 down
    participant H2 as CockroachDB host2 up

    API->>H1: open connection / ping (timeout or refused)
    API->>H2: try fallback host
    H2-->>API: connection established
    API-->>API: query succeeds through pool
```

What happens on a node failure:

1. An **existing connection** that was open to the dead node returns a connection/network error; the API surfaces an error (5xx) rather than silently repeating a transaction.
2. The pool opens a **new connection** and tries the next host in `DATABASE_URL` automatically.
3. `/readyz` pings the database and shows readiness/failure.
4. Safe client retries can use the same `Idempotency-Key` for order/payment creation; reads can also be retried.

Pool and timeout settings: `DATABASE_CONNECT_TIMEOUT=10s`, `DATABASE_POOL_MAX_CONNS=20`, `DATABASE_POOL_MIN_CONNS=2`, `DATABASE_POOL_MAX_CONN_LIFETIME=30m`, `DATABASE_POOL_MAX_CONN_IDLE_TIME=5m`.

Local Compose uses a single-node service (`cockroachdb`) for low resource use; the legacy 3-node Compose file exposes three hosts, and Kubernetes can point at a multi-node service when scaled.

Verification: **`TestOpenFailsOverToReachableHost`** (added in `backend/internal/database/failover_test.go`) opens a DSN whose first host is unreachable and whose second host is live; it verifies `database.Open` succeeds and `Ping` works. In the distributed multi-node local setup, stopping one node was also verified previously to leave reads returning 200 via other nodes.

### What was already there vs added in this update

- Serialization retries: **already implemented**; documented with details/tests above.
- Idempotent sends: **already implemented** for orders/payments + duplicate-safe payment confirmation/webhook; documented above.
- Connection failover: **already implemented** by passing the multi-host DSN to pgx; I **added** the missing regression test `backend/internal/database/failover_test.go` and documented the exact behavior and limits.
- Production code changes needed for these three points: **none**. Remaining boundaries are listed under [Limitations and notes](#limitations-and-notes).

---

## API overview

Every JSON response uses a consistent envelope:

```json
{
  "isSuccess": true,
  "statusCode": 200,
  "data": {},
  "message": "OK",
  "meta": null
}
```

Paginated endpoints fill `meta` with `page`, `limit`, `total`, `totalPages`.

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/healthz`, `/readyz` | – | Liveness / DB readiness |
| POST | `/api/v1/auth/register` | – | Create Keycloak user + sync app user |
| POST | `/api/v1/auth/login` | – | Password grant; returns access/refresh tokens |
| POST | `/api/v1/auth/refresh` | – | Refresh token grant |
| POST | `/api/v1/auth/logout` | – | Revoke refresh token |
| POST | `/api/v1/auth/change-password` | Bearer | Verify old password + set new |
| POST | `/api/v1/auth/reset-password` | – | Requires SMTP; otherwise 503 |
| GET/PATCH | `/api/v1/me` | Bearer | Profile |
| GET/POST/DELETE | `/api/v1/me/documents` | Bearer | Travel documents |
| GET | `/api/v1/me/sessions` | Bearer | Keycloak sessions |
| GET | `/api/v1/airports` | – | Airports |
| GET | `/api/v1/flights`, `/flights/{id}`, `/flights/{id}/seats` | – | Flight search/details/seats |
| GET | `/api/v1/hotels`, `/hotels/{id}`, `/hotels/{id}/rooms` | – | Hotel/room search/availability |
| POST | `/api/v1/orders` | Bearer + `Idempotency-Key` | Create held order |
| GET | `/api/v1/orders`, `/orders/{id}` | Bearer | List/details |
| POST | `/api/v1/orders/{id}/cancel` | Bearer | Cancel order + refund |
| POST | `/api/v1/orders/{id}/payments` | Bearer + `Idempotency-Key` | Create mock payment |
| GET/POST | `/api/v1/payments/{id}`, `/payments/{id}/confirm`, `/payments/{id}/events` | Bearer | Payment state/confirm/audit |
| POST | `/api/v1/payments/webhook` | HMAC signature | Payment provider callback |
| GET | `/api/v1/bookings`, `/bookings/{id}` | Bearer | Booking list/details |
| POST | `/api/v1/bookings/{id}/cancel` | Bearer | Cancel booking + refund |

Example idempotent order request:

```bash
curl -X POST http://localhost:8000/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{"currency":"USD","items":[{
        "type":"flight",
        "flight_seat_id":"<seat-uuid>",
        "passenger":{"full_name":"Ada Lovelace","date_of_birth":"1990-01-01","nationality":"EG"}
      }]}'
```

Authentication is handled by Keycloak. Access tokens are validated locally against the realm JWKS; the backend maps the token subject (`sub`) to `users.keycloak_user_id`. No endpoint trusts a user ID supplied in a request body.

---

## Testing and verification

```bash
# Go unit + CockroachDB integration tests (local CockroachDB must be up)
cd backend
TEST_DATABASE_URL='postgresql://root@localhost:26257/travelista?sslmode=disable' go test -count=1 ./...

# Go vet
go vet ./...

# Frontend production build/typecheck
cd ../frontend
npm run build

# Frontend lint
npm run lint

# Local Compose smoke checks
curl http://localhost:8000/healthz
curl http://localhost:8000/readyz
curl "http://localhost:8000/api/v1/flights?limit=1"
curl http://localhost:5173/healthz

# Kubernetes manifest/Helm validation
make infra-validate
```

Current verification highlights:

- Go test suite passes against real CockroachDB, including serialization retry, idempotency, concurrency/inventory tests, and the new failover test.
- Frontend `tsc -b && vite build` succeeds; lint reports 0 errors (only existing React hook warnings).
- Migrations `0001`–`0003` apply and re-run idempotently.
- Local Compose stack and Kubernetes deployment were exercised for health, catalogue APIs, Keycloak register/login/refresh, and order/payment flows against CockroachDB.

---

## Limitations and notes

- **Local single-node CockroachDB** (Compose/Kubernetes current local setup) has no replica HA. The backend DSN supports a multi-host list for failover when multiple nodes are available.
- **Failover scope:** pgx fails over **new connections** to the next healthy host. An in-flight query/transaction on a dead connection is not automatically replayed at the driver layer; the client should retry. Order/payment writes are safe to retry with the same `Idempotency-Key`.
- **Cross-service registration:** Keycloak user creation and application-row sync are separate systems and not a distributed 2PC transaction; the API returns errors if the second step fails. This is not part of the three database mechanisms above.
- **Social sign-in** (Google/Apple) is not configured; the UI reports it as unavailable.
- **Password reset email** requires SMTP configured in Keycloak; without it the API returns 503 with an explanation.
- **Payment provider** is simulated (`mock`); no real card data or gateway is used.
- Never commit `.env`, real Kubernetes Secrets, or credentials. Use `.env.example` placeholders and the secret sync targets/Makefile targets.
- Never run `docker compose down -v` when you want to keep local database volumes.
