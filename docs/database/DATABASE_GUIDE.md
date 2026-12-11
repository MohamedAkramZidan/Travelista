# Travel Booking Database Guide

Backend implementation reference for the travel booking schema, targeting **CockroachDB v23.1**. This document describes the database objects, relationships, booking/payment invariants, and the application responsibilities that are not enforced by the DDL.

## 1. Scope and assumptions

- The schema supports users, orders, flight and room bookings, payments, and idempotency records.
- UUID primary keys are supplied by the application. Generate them before inserts; this guide does not add a UUID default.
- Monetary values use `DECIMAL(12,2)`. Store currency separately as a three-character code.
- All foreign keys use `ON DELETE RESTRICT`, preserving transaction and audit history.
- `updated_at` defaults on insert, but the application must update it on every mutation.
- The DDL below is intended for a new, empty database. Apply it in order because types and referenced tables must exist before their dependents.

An order is the aggregate for a checkout. It may contain multiple booking lines; a payment is tied to both its order and user through a composite foreign key. Booking rows retain price and currency snapshots so later catalog price changes do not rewrite purchase history.

## 2. CockroachDB 23.1 DDL

Run with a CockroachDB SQL client against the intended database. If using a hosted cluster, create/select the database through your deployment tooling and omit the `CREATE DATABASE`/`USE` lines if your account lacks those permissions.

## 3. Invariants and backend responsibilities

### Checkout and order totals

The database checks that `orders.total_amount` is non-negative. It does not calculate the order total from booking lines or ensure all lines use one currency. During checkout, calculate the total from the server-side price snapshots, validate currency consistency, and persist the order and its booking rows in one transaction.

### Flight seat holds

`flight_bookings_active_seat_uq` allows only one booking per seat while its status is `held` or `confirmed`. When a hold expires, update its status to `expired` so the seat is available again. The unique index is the final concurrency guard; handle unique-constraint conflicts as an unavailable seat and retry/return a clear response as appropriate.

### Room availability

The schema checks valid date order, but it does not prevent overlapping room bookings or enforce `rooms.total_rooms` capacity. CockroachDB does not provide PostgreSQL exclusion constraints for this use case. Implement availability checks and reservation writes transactionally, with a contention-safe inventory/reservation strategy. Define whether `room_id` represents an individual physical room or a room type/inventory pool; the source schema does not specify this, and it affects overlap logic.

### Payments

The composite `(order_id, user_id)` foreign key ensures payment ownership matches the order. The partial unique index permits at most one `paid` payment per order. The application must also:

- Verify `payments.amount` and `payments.currency` against the order.
- Validate provider callbacks/webhooks and make webhook handling idempotent.
- Enforce valid status transitions and set `paid_at` consistently.
- Append a `payment_events` row whenever a status transition occurs; treat the log as append-only in service code and database permissions.
- Handle payment-provider calls outside the SQL transaction, then persist their results in a new transaction.

### Idempotency

Use `(user_id, idempotency_key)` as the request scope. On a repeated key, compare `request_hash`; return the previously stored response for a matching request, and reject a different request payload. Set status, response fields, and linked IDs consistently. Clean up expired rows with a scheduled job only after the retention policy permits it.

### User and passenger ownership

The schema ensures passengers belong to a user, but does not ensure a passenger used in a booking belongs to the same user who owns the booking's order. Check that association in application logic or redesign the booking relationship to carry and constrain the owner.

### Time and expiry

Use UTC instants in `TIMESTAMPTZ`. A background worker should find and transition expired pending orders/holds. Treat the expiry timestamp as a deadline and verify it again in the transaction that confirms a booking or payment to avoid races with the worker.

### Case-insensitive email

Email values are stored as `STRING`; the unique functional index on `lower(email)` enforces case-insensitive uniqueness. Normalize email consistently in the application for lookup and display policy. This replaces PostgreSQL `citext` without requiring an extension.

## 5. Suggested transaction flows

### Create order and hold inventory

1. Validate the user, passenger ownership, requested inventory, and current catalog prices.
2. Begin a serializable transaction.
3. Insert the pending order and booking rows with immutable price/currency snapshots and an expiry deadline.
4. Let uniqueness/availability conflicts abort the attempt; retry the transaction on CockroachDB serialization errors using bounded retries.
5. Commit, then return the order and expiry information.

### Complete payment

1. Call the payment provider outside the database transaction.
2. In a transaction, re-read the order and payment, check ownership, expiry, amount, currency, and current state.
3. Apply the allowed payment transition, set `paid_at`, confirm the order/bookings, and insert a payment event.
4. Commit. Handle webhook retries using provider event identity/idempotency data.

## 6. Index guide

| Index | Purpose |
|---|---|
| `users_email_lower_uq` | Case-insensitive account lookup and uniqueness |
| `orders_user_id_idx` | User order history |
| `orders_status_expires_at_idx` | Expiry worker scans |
| `payments_provider_payment_uq` | Provider callback lookup and uniqueness when an external ID is present |
| `payments_one_paid_per_order_uq` | Prevent multiple successful payments for one order |
| `payments_status_created_at_idx` | Reconciliation scans |
| `payment_events_payment_created_at_idx` | Ordered payment audit history |
| `idempotency_keys_expires_at_idx` | Expired key cleanup |
| `flights_route_departure_idx` | Flight search by route and departure time |
| `flight_bookings_active_seat_uq` | Active seat uniqueness under concurrent booking |
| `hotels_country_city_idx` | Hotel location search |
| `room_bookings_room_id_idx` | Room availability queries |

## 7. Operational notes

- CockroachDB uses serializable transactions. Application code must retry transactions aborted with retryable serialization errors; retry the whole transaction, not only the last statement.
- Keep external network calls out of transactions so retries do not repeat provider charges or other side effects.
- Avoid logging passwords, payment credentials, or passenger document numbers. Encrypt sensitive passenger documents in the application or use an approved key-management strategy.
- Treat enum changes as schema migrations and deploy compatible application code alongside them.
- The DDL cannot guarantee the service-level constraints documented above. Include them in application validation and transaction logic, and monitor for failed retries and expired holds.

## 8. Source schema gaps to resolve

Before production, decide and document: room inventory semantics; whether a room booking can reserve multiple units; whether flight booking requires passenger/order ownership at the database level; maximum valid `total_seats`, `total_rooms`, and `guests`; allowed currency codes; and the exact order/payment/booking state transition graph.


## 9. Entity purpose, relationship cardinality, and attribute rationale

Cardinality notation: `1` means exactly one; `0..1` means optional; `0..*` means zero or many. The foreign keys in the DDL make child-to-parent links mandatory unless the column is nullable.

### Why each entity exists

| Entity | Purpose |
|---|---|
| `users` | Customer account and ownership root for orders, payments, saved passengers, and idempotency keys. |
| `orders` | Checkout aggregate that owns the final amount, lifecycle, and expiry deadline. |
| `payments` | One external payment attempt/result for an order, retaining processor identifiers and amount/currency. |
| `payment_events` | Append-only audit trail for payment status transitions and their source. |
| `idempotency_keys` | Makes retried API requests safe and lets the service replay a prior response. |
| `airports` | Normalized airport reference data used by flight routes and search. |
| `flights` | A scheduled flight instance, with carrier, endpoints, and absolute times. |
| `flight_seats` | Sellable seat inventory and current price for a particular flight. |
| `passengers` | Traveler profiles saved by an account; the traveler can differ from the account holder. |
| `flight_bookings` | Order line reserving one seat for one passenger, with status and purchase price snapshot. |
| `hotels` | Property catalog and address data. |
| `rooms` | Room or room-category catalog/inventory under a hotel, with capacity and current rate. |
| `room_bookings` | Order line reserving a room inventory item over a date interval, with a price snapshot. |

### Relationship cardinalities and rationale

| Parent → child | Cardinality | Why |
|---|---|---|
| User → Order | User `0..*` Orders; Order `1` User | A customer may have no orders or many; every order needs an owner for authorization and history. |
| User → Payment | User `0..*` Payments; Payment `1` User | Payments are attributable to an account. Composite order/user FK prevents mismatched ownership. |
| Order → Payment | Order `0..*` Payments; Payment `1` Order | Supports retries or provider attempts; the partial unique index allows at most one paid payment per order. |
| Payment → Payment Event | Payment `0..*` Events; Event `1` Payment | A payment can have no transitions yet or many audit events. |
| User → Idempotency Key | User `0..*` Keys; Key `1` User | Keys are scoped per account; composite PK permits another user to reuse the same token. |
| Order → Idempotency Key | Order `0..*` Keys; Key `0..1` Order | A key may be stored before an order exists or for a request that creates none. |
| Payment → Idempotency Key | Payment `0..*` Keys; Key `0..1` Payment | Optional link to the result that should be replayed for a retry. |
| Airport → Flight (origin) | Airport `0..*` Flights; Flight `1` origin | Many scheduled flights may leave one airport; origin is a required airport reference. |
| Airport → Flight (destination) | Airport `0..*` Flights; Flight `1` destination | Many flights may arrive at one airport; destination is a separate role/reference. |
| Flight → Flight Seat | Flight `0..*` Seats; Seat `1` Flight | Seats are inventory for a specific scheduled flight. |
| Flight Seat → Flight Booking | Seat `0..*` historical bookings; Booking `1` Seat | Keeps cancelled/expired history; partial unique index allows at most one held/confirmed booking at once. |
| User → Passenger | User `0..*` Passengers; Passenger `1` User | Accounts may save multiple travelers; each profile has one controlling account. |
| Passenger → Flight Booking | Passenger `0..*` Bookings; Booking `1` Passenger | A traveler can travel repeatedly; each booking line identifies one traveler. |
| Order → Flight Booking | Order `0..*` Flight lines; Flight line `1` Order | Allows an order to contain multiple passenger/seat reservations. |
| Hotel → Room | Hotel `0..*` Rooms; Room `1` Hotel | A property contains multiple room records; each belongs to one property. |
| Room → Room Booking | Room `0..*` historical bookings; Booking `1` Room | Supports repeated stays over time; date conflicts and inventory capacity require transactional service logic. |
| Order → Room Booking | Order `0..*` Room lines; Room line `1` Order | Allows accommodation to be part of the same checkout. |

### Why each attribute exists

#### `users`

| Attribute | Rationale |
|---|---|
| `id` | Stable UUID referenced by account-owned records. |
| `full_name` | Account display/contact name; separate from traveler names. |
| `email` | Login/contact identifier; unique index on `lower(email)` makes uniqueness case-insensitive. |
| `email_verified_at` | Nullable verification time; null indicates unverified. |
| `password_hash` | Stores a password hash, never a plaintext password. |
| `created_at`, `updated_at` | Account audit/lifecycle times; service maintains `updated_at`. |
| `deleted_at` | Soft deletion marker preserving booking/payment history. |

#### `orders`

| Attribute | Rationale |
|---|---|
| `order_id` | Stable checkout identifier and parent key for payments/booking lines. |
| `user_id` | Owner used for authorization and account history. |
| `status` | Order lifecycle: pending, confirmed, cancelled, expired. |
| `total_amount` | Checkout total snapshot; nonnegative check. Service calculates from lines. |
| `expires_at` | Hold/payment deadline used by confirmation logic and expiry worker. |
| `created_at`, `updated_at` | Order audit timestamps; update time is maintained by service. |

#### `payments`

| Attribute | Rationale |
|---|---|
| `payment_id` | Internal stable payment attempt identifier. |
| `order_id`, `user_id` | Link attempt to order and owner; composite FK ensures they match. |
| `provider` | Processor name for routing, callbacks, and reconciliation. |
| `provider_payment_id` | Nullable processor identifier, unavailable before provider creates the payment. |
| `amount`, `currency` | Submitted/settled amount and ISO-style currency code; service compares with order. |
| `status` | Payment lifecycle including pending, action-required, paid, failed, refunded. |
| `paid_at` | Nullable timestamp set when payment is confirmed paid. |
| `created_at`, `updated_at` | Payment attempt creation and last-change times. |

#### `payment_events`

| Attribute | Rationale |
|---|---|
| `payment_event_id` | Unique audit event identifier. |
| `payment_id` | Required parent payment. |
| `old_status`, `new_status` | Before/after lifecycle values; old status may be null for initial event. |
| `source` | Identifies webhook, API, reconciliation, or admin origin. |
| `metadata` | Optional structured, sanitized event context; never store secrets. |
| `created_at` | Timestamp used to order the audit history. |

#### `idempotency_keys`

| Attribute | Rationale |
|---|---|
| `user_id`, `idempotency_key` | Composite PK makes the request token unique within one user. |
| `request_hash` | Detects reuse of a token with a different payload. |
| `status` | Tracks processing, completion, or failure. |
| `order_id`, `payment_id` | Nullable links to records created/handled by the request. |
| `response_status`, `response_body` | Optional stored result for returning the same response on retry. |
| `created_at`, `expires_at` | Supports retention and cleanup policy. |

#### `airports` and `flights`

| Attribute | Rationale |
|---|---|
| `airports.iata_code` | Three-character airport key referenced by routes. |
| `airports.name` | Human-readable airport display name. |
| `airports.city`, `airports.country` | Location display and search facets. |
| `airports.timezone` | IANA zone for local-time display; flight instants remain `TIMESTAMPTZ`. |
| `flights.flight_id` | Stable ID for a scheduled flight instance. |
| `airline`, `flight_number` | Carrier and public schedule identifier. |
| `total_seats` | Capacity/reporting field; should reconcile with seat rows. |
| `origin`, `destination` | Required airport endpoints; check rejects same endpoint. |
| `departure_time`, `arrival_time` | Absolute schedule instants; check requires arrival after departure. |
| `created_at` | Catalog record creation/ingestion time. |

#### `flight_seats`

| Attribute | Rationale |
|---|---|
| `flight_seat_id` | Stable inventory key referenced by a booking. |
| `flight_id` | Owning scheduled flight. |
| `seat_number` | Traveler-facing label, unique within a flight. |
| `cabin_class` | Fare cabin classification; service should validate allowed values. |
| `price`, `currency` | Current offer price and currency; booking stores a historical snapshot. |

#### `passengers` and `flight_bookings`

| Attribute | Rationale |
|---|---|
| `passengers.passenger_id` | Stable saved-traveler identifier. |
| `passengers.user_id` | Account that owns/controls the profile. |
| `passengers.full_name` | Traveler name required for ticketing. |
| `passengers.date_of_birth` | Carrier eligibility/documentation data. |
| `passengers.nationality` | Optional two-letter nationality for travel requirements. |
| `passengers.document_type`, `document_number` | Optional travel document details; protect as sensitive data. |
| `passengers.created_at` | Profile creation time. |
| `flight_bookings.flight_booking_id` | Stable reservation-line identifier. |
| `flight_bookings.order_id` | Parent checkout. |
| `flight_bookings.flight_seat_id` | Exact inventory unit reserved. |
| `flight_bookings.passenger_id` | Traveler assigned to that seat. |
| `flight_bookings.status` | Held/confirmed/cancelled/expired lifecycle driving seat availability. |
| `flight_bookings.price_paid`, `currency` | Immutable fare and currency snapshot. |
| `flight_bookings.expires_at`, `cancelled_at` | Optional hold deadline and cancellation time. |
| `flight_bookings.created_at` | Reservation creation time. |

#### `hotels`, `rooms`, and `room_bookings`

| Attribute | Rationale |
|---|---|
| `hotels.hotel_id` | Stable property identifier. |
| `hotels.name` | Property display/search name. |
| `hotels.street`, `city`, `country` | Address, location filtering, and duplicate detection fields. |
| `rooms.room_id` | Stable room or room-category inventory identifier; define which in the domain model. |
| `rooms.hotel_id` | Parent property. |
| `rooms.name` | Property-scoped room label/category. |
| `rooms.room_type` | Optional descriptive classification. |
| `rooms.capacity` | Occupancy limit; positive check prevents invalid capacity. |
| `rooms.price_per_night`, `currency` | Current catalog rate and currency; booking total is snapshotted. |
| `rooms.total_rooms` | Quantity in the inventory pool; service enforces positive quantity and availability. |
| `room_bookings.room_booking_id` | Stable reservation-line ID. |
| `room_bookings.order_id`, `room_id` | Checkout owner and reserved room inventory/category. |
| `room_bookings.status` | Hold/confirmation/cancellation/expiry lifecycle. |
| `start_date`, `end_date` | Check-in/check-out; end date is exclusive for hotel-night calculations. |
| `guests` | Requested occupancy, checked against room capacity by service. |
| `total_price`, `currency` | Immutable price snapshot for the stay. |
| `expires_at`, `cancelled_at` | Optional hold expiry and cancellation time. |
| `created_at` | Reservation creation time. |

#### Enums

`order_status`, `payment_status`, `booking_status`, and `idempotency_status` restrict columns to known lifecycle values. They do not define valid transitions; the backend must enforce the transition graph.
