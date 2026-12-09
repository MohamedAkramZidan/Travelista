# Travel Booking System: Entity Descriptions

## 1. User

A registered account that makes bookings and payments.

| Attribute | Kind | Description |
|---|---|---|
| user_id | PK | Unique identifier of the user |
| full_name | Simple | User's full name |
| email | Simple | Login email, unique per user |
| password_hash | Simple | Hashed password (never the plain text) |
| created_at | Simple | Account creation timestamp |

**Relationships:** *makes* Booking, *pays* Payment, *owns* Idempotency_Key.

---

## 2. Booking

A single reservation made by a user. It can include flights, rooms, or both.

| Attribute | Kind | Description |
|---|---|---|
| booking_id | PK | Unique identifier of the booking |
| booking_type | Simple | What the booking contains (flight, hotel, or package) |
| status | Simple | Pending, confirmed, cancelled, etc. |
| check_in | Simple | Hotel check-in date (hotel bookings) |
| check_out | Simple | Hotel check-out date (hotel bookings) |
| room_count | Simple | Number of rooms booked |
| total_amount | Simple | Total price charged |
| created_at | Simple | Booking creation timestamp |
| traveler_count | Derived | Number of Traveler records in the booking |

**Relationships:** *made by* User, *includes* Traveler, *booked in* Flight (with `direction`), *booked in* Room_Type, *reserves* Flight_Seat, *paid by* Payment, *created by* Idempotency_Key.

---

## 3. Traveler (weak entity, owned by Booking)

A person travelling under a booking. Airlines require details for each passenger.

| Attribute | Kind | Description |
|---|---|---|
| traveler_no | Partial key | Traveler's position within the booking (1, 2, 3…) |
| full_name | Simple | Name exactly as on the passport |
| date_of_birth | Simple | Used to classify adult, child, or infant |
| traveler_type | Simple | Adult, child, or infant |
| passport_number | Simple | Travel document number |

**Relationships:** *included in* Booking (identifying).

---

## 4. Payment

A payment transaction for a booking.

| Attribute | Kind | Description |
|---|---|---|
| payment_id | PK | Unique identifier of the payment |
| amount | Simple | Amount paid |
| status | Simple | Pending, succeeded, failed, refunded |
| created_at | Simple | Payment timestamp |

**Relationships:** *paid by* User, *pays for* Booking.

---

## 5. Idempotency_Key (weak entity, owned by User)

Prevents duplicate bookings when the same request is sent twice, for example after a double-click or a network retry.

| Attribute | Kind | Description |
|---|---|---|
| idempotency_key | Partial key | Client-generated key unique per user |
| request_hash | Simple | Hash of the request body, to detect a reused key with a different request |
| created_at | Simple | When the key was first used |

**Relationships:** *owned by* User (identifying), *creates* Booking.

---

## 6. Flight

A bookable flight itinerary from an origin to a final destination. It is made of one or more segments.

| Attribute | Kind | Description |
|---|---|---|
| flight_id | PK | Unique identifier of the itinerary |
| departure_time | Derived | Departure time of the first segment |
| arrival_time | Derived | Arrival time of the last segment |
| duration | Derived | Arrival minus departure (timezone-aware) |
| stops | Derived | Number of segments − 1 |

**Relationships:** *consists of* Flight_Segment, *priced as* Flight_Fare, *has* Flight_Seat, *booked in* Booking.

---

## 7. Flight_Segment (weak entity, owned by Flight)

One physical leg of an itinerary, for example Cairo → Istanbul.

| Attribute | Kind | Description |
|---|---|---|
| segment_no | Partial key | Order of the leg within the flight (1, 2…) |
| flight_number | Simple | Airline's flight number, e.g. MS 735 |
| departure_time | Simple | Leg departure time, stored with timezone |
| arrival_time | Simple | Leg arrival time, stored with timezone |

**Relationships:** *part of* Flight (identifying), *departs from* Airport, *arrives at* Airport, *operated by* Airline.

---

## 8. Airport

An airport that segments depart from or arrive at.

| Attribute | Kind | Description |
|---|---|---|
| airport_code | PK | IATA code, e.g. CAI, HBE |
| name | Simple | Airport name |
| city | Simple | City served |
| country | Simple | Country |

**Relationships:** *departure point of* Flight_Segment, *arrival point of* Flight_Segment.

---

## 9. Airline

The company operating a flight segment.

| Attribute | Kind | Description |
|---|---|---|
| airline_id | PK | Unique identifier, e.g. IATA code MS |
| name | Simple | Airline name |
| logo_url | Simple | Logo shown in search results |

**Relationships:** *operates* Flight_Segment.

---

## 10. Flight_Fare (weak entity, owned by Flight)

The price of a flight in a specific cabin class.

| Attribute | Kind | Description |
|---|---|---|
| cabin_class | Partial key | Economy, premium economy, business, first |
| price | Simple | Price per traveler in this class |
| seats_left | Derived | Count of unreserved seats of this class on the flight |

**Relationships:** *fare of* Flight (identifying).

---

## 11. Flight_Seat

A physical seat on a flight.

| Attribute | Kind | Description |
|---|---|---|
| seat_id | PK | Unique identifier of the seat |
| seat_number | Simple | Seat label, e.g. 14C |
| cabin_class | Simple | Class the seat belongs to |

**Relationships:** *belongs to* Flight, *reserved by* Booking.

---

## 12. Hotel

A property offering rooms.

| Attribute | Kind | Description |
|---|---|---|
| hotel_id | PK | Unique identifier of the hotel |
| name | Simple | Hotel name |
| summary | Simple | Short description shown on the hotel page |
| star_rating | Simple | Official star classification (1–5) |
| review_score | Simple | Average guest rating, e.g. 8.7/10 |
| review_count | Simple | Number of guest reviews behind the score |
| photo_url | Multivalued | Hotel photos |
| highlight | Multivalued | Selling points, e.g. "Beachfront", "Near metro" |
| address | Composite | country, city, street, coordinates (lat/long, for map display and distance sorting) |
| avg_price | Derived | Average nightly price computed from room inventory |

**Relationships:** *offers* Room_Type, *has amenity* Amenity.

---

## 13. Amenity

A facility or service a hotel can provide, such as a spa, kids' pool, or room service. Stored once and shared across hotels.

| Attribute | Kind | Description |
|---|---|---|
| amenity_id | PK | Unique identifier |
| name | Simple | e.g. "Full-service spa", "Bar and lounge" |
| category | Simple | Grouping for display and filters, e.g. Wellness, Food & drink, Family |

**Relationships:** *available at* Hotel (M:N).

---

## 14. Room_Type

A category of room in a hotel, for example "Deluxe Double, Sea View".

| Attribute | Kind | Description |
|---|---|---|
| room_type_id | PK | Unique identifier |
| name | Simple | Room type name |
| capacity | Simple | Maximum number of guests |
| area_sqm | Simple (optional) | Room size in square metres |
| photo_url | Multivalued | Room photos |
| bed | Multivalued composite | bed_type (single, double, king…) and bed_count; e.g. 1 double + 1 single |
| starting_price | Derived | Lowest current price across its rate plans and dates |

**Relationships:** *offered by* Hotel, *sold as* Rate_Plan, *has stock* Room_Inventory, *booked in* Booking.

---

## 15. Rate_Plan

One way of selling a room type, with its own refund, meal, and price conditions. Search filters such as "fully refundable" and "breakfast included" query this entity.

| Attribute | Kind | Description |
|---|---|---|
| rate_plan_id | PK | Unique identifier |
| name | Simple | e.g. "Breakfast included, free cancellation" |
| is_refundable | Simple | Whether the booking can be refunded |
| meal_plan | Simple | None, breakfast, half board, full board |
| cancellation_policy | Simple | Cancellation terms, e.g. free until 48h before check-in |
| price_adjustment | Simple | Amount added to or subtracted from the nightly inventory price |

**Relationships:** *rate of* Room_Type.

---

## 16. Room_Inventory (weak entity, owned by Room_Type)

Daily availability and base price for a room type.

| Attribute | Kind | Description |
|---|---|---|
| stay_date | Partial key | The night this record covers |
| available_rooms | Simple | Rooms of this type still available that night |
| price_per_night | Simple | Base price for that night, before the rate-plan adjustment |

**Relationships:** *stock of* Room_Type (identifying).

---

## Relationship Summary

| Relationship | Entities | Cardinality | Notes |
|---|---|---|---|
| makes | User – Booking | 1 : N | |
| pays | User – Payment | 1 : N | |
| paid by | Booking – Payment | 1 : 0..1 | |
| owns | User – Idempotency_Key | 1 : N | Identifying |
| created by | Idempotency_Key – Booking | 1 : 0..1 | |
| includes | Booking – Traveler | 1 : 1..N | Identifying |
| booked in | Booking – Flight | M : N | Attribute: `direction` (outbound / return) |
| booked in | Booking – Room_Type | N : 1 | |
| reserves | Booking – Flight_Seat | 1 : N | |
| consists of | Flight – Flight_Segment | 1 : 1..N | Identifying |
| departs from | Flight_Segment – Airport | N : 1 | |
| arrives at | Flight_Segment – Airport | N : 1 | |
| operated by | Flight_Segment – Airline | N : 1 | |
| priced as | Flight – Flight_Fare | 1 : 1..N | Identifying |
| has | Flight – Flight_Seat | 1 : N | |
| offers | Hotel – Room_Type | 1 : 1..N | |
| has amenity | Hotel – Amenity | M : N | |
| sold as | Room_Type – Rate_Plan | 1 : 1..N | |
| has stock | Room_Type – Room_Inventory | 1 : N | Identifying |