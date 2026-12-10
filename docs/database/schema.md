# Relational Schema: Travel Booking System

**Notation:** <u>underlined</u> = primary key (shown as **PK**), `→` = foreign key, `NULL` = optional, all other columns are `NOT NULL`.

## 1. Schema at a glance

```
User(user_id, full_name, email, password_hash, created_at)
Idempotency_Key(user_id→User, idempotency_key, request_hash, created_at)
Booking(booking_id, user_id→User, booking_type, status, check_in NULL, check_out NULL,
        room_count NULL, total_amount, created_at, room_type_id→Room_Type NULL,
        idem_user_id NULL, idem_key NULL)       -- (idem_user_id, idem_key) → Idempotency_Key
Traveler(booking_id→Booking, traveler_no, full_name, date_of_birth, traveler_type, passport_number)
Payment(payment_id, user_id→User, booking_id→Booking, amount, status, created_at)

Airport(airport_code, name, city, country)
Airline(airline_id, name, logo_url)
Flight(flight_id)
Flight_Segment(flight_id→Flight, segment_no, flight_number, departure_time, arrival_time,
               origin_airport→Airport, destination_airport→Airport, airline_id→Airline)
Flight_Fare(flight_id→Flight, cabin_class, price)
Flight_Seat(seat_id, flight_id→Flight, seat_number, cabin_class, booking_id→Booking NULL)
Booking_Flight(booking_id→Booking, flight_id→Flight, direction)

Hotel(hotel_id, name, summary, star_rating, review_score, review_count,
      country, city, street, latitude, longitude)
Hotel_Photo(hotel_id→Hotel, photo_url)
Hotel_Highlight(hotel_id→Hotel, highlight)
Amenity(amenity_id, name, category)
Hotel_Amenity(hotel_id→Hotel, amenity_id→Amenity)
Room_Type(room_type_id, hotel_id→Hotel, name, capacity, area_sqm NULL)
Room_Type_Photo(room_type_id→Room_Type, photo_url)
Room_Type_Bed(room_type_id→Room_Type, bed_type, bed_count)
Rate_Plan(rate_plan_id, room_type_id→Room_Type, name, is_refundable, meal_plan,
          cancellation_policy, price_adjustment)
Room_Inventory(room_type_id→Room_Type, stay_date, available_rooms, price_per_night)
```

Primary keys: `User(user_id)`, `Idempotency_Key(user_id, idempotency_key)`, `Booking(booking_id)`, `Traveler(booking_id, traveler_no)`, `Payment(payment_id)`, `Airport(airport_code)`, `Airline(airline_id)`, `Flight(flight_id)`, `Flight_Segment(flight_id, segment_no)`, `Flight_Fare(flight_id, cabin_class)`, `Flight_Seat(seat_id)`, `Booking_Flight(booking_id, flight_id)`, `Hotel(hotel_id)`, `Hotel_Photo(hotel_id, photo_url)`, `Hotel_Highlight(hotel_id, highlight)`, `Amenity(amenity_id)`, `Hotel_Amenity(hotel_id, amenity_id)`, `Room_Type(room_type_id)`, `Room_Type_Photo(room_type_id, photo_url)`, `Room_Type_Bed(room_type_id, bed_type)`, `Rate_Plan(rate_plan_id)`, `Room_Inventory(room_type_id, stay_date)`.

---

## 2. Tables in detail

### User
| Column | Type | Constraints |
|---|---|---|
| user_id | INT | **PK** |
| full_name | VARCHAR(100) | |
| email | VARCHAR(255) | UNIQUE |
| password_hash | VARCHAR(255) | |
| created_at | TIMESTAMP | |

### Idempotency_Key
| Column | Type | Constraints |
|---|---|---|
| user_id | INT | **PK**, FK → User |
| idempotency_key | VARCHAR(64) | **PK** |
| request_hash | VARCHAR(64) | |
| created_at | TIMESTAMP | |

### Booking
| Column | Type | Constraints |
|---|---|---|
| booking_id | INT | **PK** |
| user_id | INT | FK → User |
| booking_type | VARCHAR(20) | flight / hotel / package |
| status | VARCHAR(20) | |
| check_in | DATE | NULL (flight-only bookings) |
| check_out | DATE | NULL, `check_out > check_in` |
| room_count | INT | NULL, `> 0` |
| total_amount | DECIMAL(10,2) | |
| created_at | TIMESTAMP | |
| room_type_id | INT | NULL, FK → Room_Type |
| idem_user_id, idem_key | INT, VARCHAR(64) | NULL, composite FK → Idempotency_Key(user_id, idempotency_key), UNIQUE together |

### Traveler
| Column | Type | Constraints |
|---|---|---|
| booking_id | INT | **PK**, FK → Booking |
| traveler_no | INT | **PK** |
| full_name | VARCHAR(100) | |
| date_of_birth | DATE | |
| traveler_type | VARCHAR(10) | adult / child / infant |
| passport_number | VARCHAR(20) | |

### Payment
| Column | Type | Constraints |
|---|---|---|
| payment_id | INT | **PK** |
| user_id | INT | FK → User |
| booking_id | INT | FK → Booking |
| amount | DECIMAL(10,2) | `> 0` |
| status | VARCHAR(20) | |
| created_at | TIMESTAMP | |

### Airport
| Column | Type | Constraints |
|---|---|---|
| airport_code | CHAR(3) | **PK** |
| name | VARCHAR(100) | |
| city | VARCHAR(100) | |
| country | VARCHAR(100) | |

### Airline
| Column | Type | Constraints |
|---|---|---|
| airline_id | VARCHAR(3) | **PK** |
| name | VARCHAR(100) | |
| logo_url | VARCHAR(500) | |

### Flight
| Column | Type | Constraints |
|---|---|---|
| flight_id | INT | **PK** |

### Flight_Segment
| Column | Type | Constraints |
|---|---|---|
| flight_id | INT | **PK**, FK → Flight |
| segment_no | INT | **PK** |
| flight_number | VARCHAR(10) | |
| departure_time | TIMESTAMPTZ | |
| arrival_time | TIMESTAMPTZ | `> departure_time` |
| origin_airport | CHAR(3) | FK → Airport |
| destination_airport | CHAR(3) | FK → Airport, `<> origin_airport` |
| airline_id | VARCHAR(3) | FK → Airline |

### Flight_Fare
| Column | Type | Constraints |
|---|---|---|
| flight_id | INT | **PK**, FK → Flight |
| cabin_class | VARCHAR(20) | **PK** |
| price | DECIMAL(10,2) | `>= 0` |

### Flight_Seat
| Column | Type | Constraints |
|---|---|---|
| seat_id | INT | **PK** |
| flight_id | INT | FK → Flight |
| seat_number | VARCHAR(5) | UNIQUE with flight_id |
| cabin_class | VARCHAR(20) | (flight_id, cabin_class) FK → Flight_Fare |
| booking_id | INT | NULL, FK → Booking (NULL = seat is free) |

### Booking_Flight
| Column | Type | Constraints |
|---|---|---|
| booking_id | INT | **PK**, FK → Booking |
| flight_id | INT | **PK**, FK → Flight |
| direction | VARCHAR(10) | outbound / return |

### Hotel
| Column | Type | Constraints |
|---|---|---|
| hotel_id | INT | **PK** |
| name | VARCHAR(150) | |
| summary | TEXT | |
| star_rating | SMALLINT | 1 to 5 |
| review_score | DECIMAL(3,1) | 0 to 10 |
| review_count | INT | `>= 0` |
| country, city, street | VARCHAR | flattened composite `address` |
| latitude, longitude | DECIMAL(9,6) | flattened from `address.coordinates` |

### Hotel_Photo
| Column | Type | Constraints |
|---|---|---|
| hotel_id | INT | **PK**, FK → Hotel |
| photo_url | VARCHAR(500) | **PK** |

### Hotel_Highlight
| Column | Type | Constraints |
|---|---|---|
| hotel_id | INT | **PK**, FK → Hotel |
| highlight | VARCHAR(100) | **PK** |

### Amenity
| Column | Type | Constraints |
|---|---|---|
| amenity_id | INT | **PK** |
| name | VARCHAR(100) | UNIQUE |
| category | VARCHAR(50) | |

### Hotel_Amenity
| Column | Type | Constraints |
|---|---|---|
| hotel_id | INT | **PK**, FK → Hotel |
| amenity_id | INT | **PK**, FK → Amenity |

### Room_Type
| Column | Type | Constraints |
|---|---|---|
| room_type_id | INT | **PK** |
| hotel_id | INT | FK → Hotel |
| name | VARCHAR(100) | |
| capacity | INT | `> 0` |
| area_sqm | DECIMAL(6,2) | NULL |

### Room_Type_Photo
| Column | Type | Constraints |
|---|---|---|
| room_type_id | INT | **PK**, FK → Room_Type |
| photo_url | VARCHAR(500) | **PK** |

### Room_Type_Bed
| Column | Type | Constraints |
|---|---|---|
| room_type_id | INT | **PK**, FK → Room_Type |
| bed_type | VARCHAR(20) | **PK** (single / double / king…) |
| bed_count | INT | `> 0` |

### Rate_Plan
| Column | Type | Constraints |
|---|---|---|
| rate_plan_id | INT | **PK** |
| room_type_id | INT | FK → Room_Type |
| name | VARCHAR(100) | |
| is_refundable | BOOLEAN | |
| meal_plan | VARCHAR(20) | none / breakfast / half_board / full_board |
| cancellation_policy | TEXT | |
| price_adjustment | DECIMAL(8,2) | may be negative |

### Room_Inventory
| Column | Type | Constraints |
|---|---|---|
| room_type_id | INT | **PK**, FK → Room_Type |
| stay_date | DATE | **PK** |
| available_rooms | INT | `>= 0` |
| price_per_night | DECIMAL(10,2) | `>= 0` |

---

## 3. How the ERD was mapped

| ERD construct | Mapping rule | Result |
|---|---|---|
| Strong entity | Own table, key becomes PK | User, Booking, Payment, Flight, Airport, Airline, Flight_Seat, Hotel, Amenity, Room_Type, Rate_Plan |
| Weak entity | Own table, PK = owner's PK + partial key, owner key is also an FK | Idempotency_Key, Traveler, Flight_Segment, Flight_Fare, Room_Inventory |
| 1:N relationship | FK on the "many" side | Booking.user_id, Payment.user_id, Payment.booking_id, Room_Type.hotel_id, Rate_Plan.room_type_id, Flight_Seat.flight_id, Flight_Seat.booking_id, Booking.room_type_id, Flight_Segment's three FKs |
| 1:1 / optional 1:1 | FK on one side with UNIQUE | Booking → Idempotency_Key |
| M:N relationship | Separate junction table | Booking_Flight (carries `direction`), Hotel_Amenity |
| Multivalued attribute | Separate table, PK = owner key + value | Hotel_Photo, Hotel_Highlight, Room_Type_Photo |
| Multivalued composite | Separate table with the sub-attributes as columns | Room_Type_Bed |
| Composite attribute | Flattened into columns | Hotel.address → country, city, street, latitude, longitude |
| Derived attribute | Not stored | Booking.traveler_count, Flight.departure_time / arrival_time / duration / stops, Flight_Fare.seats_left, Room_Type.starting_price, Hotel.avg_price |

## 4. Derived values: how to compute them

```sql
-- stops
SELECT flight_id, COUNT(*) - 1 AS stops FROM Flight_Segment GROUP BY flight_id;

-- seats left per class
SELECT flight_id, cabin_class, COUNT(*) AS seats_left
FROM Flight_Seat WHERE booking_id IS NULL GROUP BY flight_id, cabin_class;

-- hotel average nightly price
SELECT rt.hotel_id, AVG(ri.price_per_night) AS avg_price
FROM Room_Type rt JOIN Room_Inventory ri USING (room_type_id) GROUP BY rt.hotel_id;
```