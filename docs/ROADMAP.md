# Travelsta Feature Roadmap

Travelsta is a distributed travel booking system built with FastAPI and intended to use CockroachDB. This roadmap orders the work by dependencies, starting with research and architecture decisions before implementation. Items are unchecked until completed.

## Current state

- The FastAPI application is initialized in `backend/app/main.py`.
- `GET /health` returns `{"status": "healthy"}` and has unit coverage.
- The project dependencies include PostgreSQL-compatible `psycopg` and Pydantic Settings, but the application does not yet connect to a database.
- The ERD in `docs/database/ERD.png` describes users, hotels, room types and inventory, flights and seats, bookings, payments, and idempotency keys.
- Authentication, booking APIs, payment processing, and inventory management are not implemented yet.

## Tasks in implementation order

### 1. Understand infrastructure and database access

Do this research before choosing implementation details that depend on deployment and database behavior.

- [ ] Research flight-data and hotel-booking data sources: compare available APIs, access requirements, coverage, and cost; investigate whether scraping is viable and permitted for any needed sources.
- [ ] Research HAProxy and determine whether it fits the project's deployment, including whether it will route traffic to API instances, CockroachDB nodes, or both.
- [ ] Learn the `psycopg` driver already listed in the project dependencies: connection management, transactions, parameterized queries, error handling, and CockroachDB compatibility.
- [ ] Record the chosen CockroachDB deployment target and how local development and production credentials will be managed.

### 2. Define operational requirements

Agree on reliability and operational needs early so they inform the application and deployment design. Implement the relevant controls alongside the features below and before production deployment.

- [ ] Decide health/readiness behavior, logging and request ID conventions, metrics, rate limits, graceful shutdown, and database connection/retry limits.
- [ ] Define consistent API error responses, request validation, and pagination limits.
- [ ] Identify deployment, monitoring, and documentation requirements.

### 3. Finalize the database schema

Use the existing ERD as a starting point and resolve gaps before creating database objects.

- [ ] Review and update `docs/database/ERD.png` to cover the intended booking flows, including cabin class, traveler type, and optional flight seat assignment.
- [ ] Define table and column names, data types, primary/foreign keys, uniqueness rules, status values, and relationships.
- [ ] Define constraints for valid statuses, positive prices, capacities, and inventory counts; use UUID identifiers and timezone-aware timestamps consistently.
- [ ] Decide how flight capacity is represented when a traveler does not choose a specific seat.

### 4. Choose and add an ORM/data-access approach

The project currently includes `psycopg` but no ORM. Choose whether to use an ORM or direct SQL before implementing persistence.

- [ ] Evaluate ORM options that work with CockroachDB and the selected `psycopg` setup; document the choice and tradeoffs.
- [ ] Add the chosen ORM and migration tooling to the project if an ORM is selected. If using direct SQL, establish a clear repository/query layer instead.
- [ ] Define how database connections/sessions are created, used in transactions, and closed during application shutdown.

### 5. Create database tables and connect the application

- [ ] Create and review migrations for the finalized schema, including tables, constraints, indexes, and foreign keys.
- [ ] Apply migrations to a local or development CockroachDB instance and confirm the schema matches the ERD.
- [ ] Add environment-based settings for the database URL and runtime environment; load secrets from environment variables.
- [ ] Connect FastAPI to the database and add startup/shutdown connection management.
- [ ] Keep `/health` as a liveness endpoint and add a database-aware readiness endpoint.

### 6. Build the travel catalog

#### Hotels and room availability

- [ ] Add read APIs to list/search hotels by location and room types by hotel, with pagination and stable sorting.
- [ ] Accept a stay date range and requested room count; find inventory rows with enough availability for every night in the range.
- [ ] Return room type, capacity, nightly price, and availability. Validate that check-out is after check-in.
- [ ] Add indexes for common filters, such as hotel location and inventory stay date, based on query patterns.

#### Flights and flight options

- [ ] Add flight search by origin, destination, departure window, passenger count, and cabin class.
- [ ] Require a cabin class for each flight traveler when creating a flight booking. Define supported classes from actual inventory/product rules rather than assuming every flight offers every class.
- [ ] Require a traveler type for each flight traveler. Define accepted types and age rules (for example, adult, child, and infant), and validate eligibility for the selected fare.
- [ ] Return schedule, airline, cabin-specific price, and availability. Prices and availability must correspond to the selected cabin class.
- [ ] Make specific seat selection optional. When selected, show only available seats in the chosen cabin class; when omitted, reserve cabin capacity without a specific seat assignment.
- [ ] Ensure search results do not guarantee availability; re-check availability as part of booking.

### 7. Create and manage bookings

- [ ] Define booking request/response schemas and authenticated endpoints to create, list, retrieve, and cancel a user's bookings. Flight booking details include each traveler's cabin class and traveler type; seat assignment is optional.
- [ ] In one database transaction, verify availability, reserve relevant inventory and any specifically selected seats, calculate/store the total, and create the booking with an initial status.
- [ ] Use serializable transactions and retry handling for CockroachDB serialization failures. Re-check availability on every retry.
- [ ] Make booking creation idempotent using the ERD's idempotency key and request hash. Repeated safe requests return the original result; reuse with a different request is rejected.
- [ ] Enforce ownership checks so users can access only their own bookings.
- [ ] Define cancellation, refund, and expiration rules; release reserved inventory according to those rules.

### 8. Add payments

- [ ] Select a payment provider and integrate it behind a small provider interface; keep credentials in secret configuration.
- [ ] Create payment records with amount, currency, status, and provider reference. Do not store card numbers or security codes.
- [ ] Treat provider callbacks/webhooks as authenticated and repeatable events; update payment state idempotently.
- [ ] Define booking status changes on payment success, failure, timeout, and refund, including how long inventory stays reserved while payment is pending.

### 9. Build the React frontend

- [ ] Create a React application with routing and a shared API client for the FastAPI backend.
- [ ] Build responsive pages for hotel and flight search, including flight cabin class and traveler type selection.
- [ ] Make flight seat selection optional in the booking flow.
- [ ] Add booking review, payment status, and booking management screens as the matching backend APIs become available.
- [ ] Handle loading, validation, empty, and API error states consistently.

### 10. Add user registration and login

This is intentionally scheduled after the core schema and booking flows. Select the authentication approach before implementation; Firebase is one option to evaluate.

- [ ] Compare Firebase Authentication with a backend-managed authentication approach and choose one.
- [ ] Add registration, login, and profile flows using the selected approach. If using Firebase, validate Firebase ID tokens in FastAPI and define how the Firebase identity maps to the `User` record.
- [ ] Store a unique normalized email and, only for backend-managed authentication, a strong password hash. Never return password hashes or sensitive tokens from the API.
- [ ] Protect account-specific endpoints and enforce booking ownership.
- [ ] Handle duplicate accounts and invalid credentials without unnecessarily disclosing whether an account exists.

## Cross-cutting operational work

Complete these as the application features are implemented and before production deployment:

- [ ] Add structured logs with request IDs; do not log credentials, tokens, or payment data.
- [ ] Add metrics for request latency, error rates, booking outcomes, transaction retries, and payment outcomes.
- [ ] Configure rate limits for authentication endpoints, database connection limits, transaction retry limits, and graceful shutdown.
- [ ] Document environment setup, migrations, API usage, and deployment configuration.
- [ ] Evaluate HAProxy findings against the actual deployment plan and implement/configure it only if selected.

## Scope note

The roadmap is based on the repository contents and current ERD. It does not assume a frontend framework other than the requested React direction, an external inventory provider, a payment vendor, or a final authentication provider. Update the tasks as decisions are made and check items off when implemented and documented.
