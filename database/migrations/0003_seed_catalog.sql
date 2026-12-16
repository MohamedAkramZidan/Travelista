-- 0003: seed catalogue data.
--
-- Idempotent: every statement uses ON CONFLICT DO NOTHING, so re-running the
-- migrations never duplicates rows. The UUIDs of the flights and hotels match
-- the identifiers the React frontend was built against.

INSERT INTO airports (iata_code, name, city, country, timezone) VALUES
  ('HBE', 'Borg El Arab International Airport', 'Alexandria', 'Egypt', 'Africa/Cairo'),
  ('CAI', 'Cairo International Airport', 'Cairo', 'Egypt', 'Africa/Cairo'),
  ('IST', 'Istanbul Airport', 'Istanbul', 'Türkiye', 'Europe/Istanbul'),
  ('DXB', 'Dubai International Airport', 'Dubai', 'United Arab Emirates', 'Asia/Dubai'),
  ('LHR', 'Heathrow Airport', 'London', 'United Kingdom', 'Europe/London'),
  ('CDG', 'Charles de Gaulle Airport', 'Paris', 'France', 'Europe/Paris'),
  ('JTR', 'Santorini International Airport', 'Santorini', 'Greece', 'Europe/Athens'),
  ('ATH', 'Athens International Airport', 'Athens', 'Greece', 'Europe/Athens')
ON CONFLICT (iata_code) DO NOTHING;

INSERT INTO flights
  (flight_id, airline, flight_number, total_seats, origin, destination,
   departure_time, arrival_time, aircraft, stops)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Turkish Airlines', 'TK 697', 180,
   'HBE', 'IST', now() + interval '7 days' + interval '3 hours',
   now() + interval '7 days' + interval '8 hours', 'Airbus A321', 0),
  ('11111111-1111-4111-8111-111111111102', 'EgyptAir', 'MS 737', 162,
   'HBE', 'IST', now() + interval '10 days' + interval '8 hours',
   now() + interval '10 days' + interval '14 hours', 'Boeing 737-800', 1),
  ('11111111-1111-4111-8111-111111111103', 'EgyptAir', 'MS 985', 150,
   'CAI', 'DXB', now() + interval '12 days' + interval '6 hours',
   now() + interval '12 days' + interval '9 hours', 'Boeing 737 MAX 8', 0),
  ('11111111-1111-4111-8111-111111111104', 'British Airways', 'BA 155', 220,
   'CAI', 'LHR', now() + interval '14 days' + interval '9 hours',
   now() + interval '14 days' + interval '14 hours', 'Boeing 787-9', 0),
  ('11111111-1111-4111-8111-111111111105', 'Aegean Airlines', 'A3 421', 140,
   'ATH', 'JTR', now() + interval '9 days' + interval '10 hours',
   now() + interval '9 days' + interval '11 hours', 'Airbus A320', 0)
ON CONFLICT (flight_id) DO NOTHING;

-- Seats for every seeded flight. 6 rows x 4 columns per cabin keeps the seat map
-- small enough to read in the UI.
INSERT INTO flight_seats
  (flight_seat_id, flight_id, seat_number, cabin_class, price, currency)
SELECT
  gen_random_uuid(),
  f.flight_id,
  concat(r.n, c.letter)::string,
  'Economy'::string,
  base_price + (r.n * 7)::decimal,
  'USD'::string
FROM flights f
CROSS JOIN generate_series(1, 6) AS r(n)
CROSS JOIN (VALUES ('A'), ('B'), ('C'), ('D')) AS c(letter)
CROSS JOIN LATERAL (
  SELECT CASE f.flight_id
    WHEN '11111111-1111-4111-8111-111111111101'::uuid THEN 286::decimal
    WHEN '11111111-1111-4111-8111-111111111102'::uuid THEN 214::decimal
    WHEN '11111111-1111-4111-8111-111111111103'::uuid THEN 198::decimal
    WHEN '11111111-1111-4111-8111-111111111104'::uuid THEN 340::decimal
    ELSE 96::decimal
  END AS base_price
) price
WHERE NOT EXISTS (
  SELECT 1 FROM flight_seats s
  WHERE s.flight_id = f.flight_id
    AND s.seat_number = concat(r.n, c.letter)::string
);

INSERT INTO hotels
  (hotel_id, name, street, city, country, star_rating, neighbourhood,
   property_type, review_score, review_count, image_src, image_alt,
   facilities, free_cancellation)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Caldera Horizon Suites',
   'Imerovigli Cliffside Road', 'Santorini', 'Greece', 5, 'Imerovigli',
   'Hotels', 9.6, 482,
   'https://doop.design/photos/pexels/6507846.jpeg?h=650&w=940',
   'Infinity pool overlooking the Aegean Sea at a Santorini hotel',
   '["Infinity pool", "Sea view", "Free Wi-Fi", "Breakfast included"]'::jsonb, true),
  ('22222222-2222-4222-8222-222222222202', 'Azure Cove Retreat',
   'Oia Promenade 14', 'Santorini', 'Greece', 5, 'Oia',
   'Resorts', 9.3, 316,
   'https://doop.design/photos/pexels/15532710.jpeg?h=650&w=940',
   'White luxury resort architecture and swimming pools in Santorini',
   '["Swimming pool", "Spa & wellness", "Free Wi-Fi", "Airport shuttle"]'::jsonb, true),
  ('22222222-2222-4222-8222-222222222203', 'Bosphorus Grand Hotel',
   'Karaköy Sahil Yolu 8', 'Istanbul', 'Türkiye', 4, 'Karaköy',
   'Hotels', 8.9, 254,
   'https://doop.design/photos/pexels/7031731.jpeg?h=650&w=940',
   'Modern hotel room with a view over the Bosphorus',
   '["Sea view", "Fitness centre", "Free Wi-Fi", "Breakfast included"]'::jsonb, true),
  ('22222222-2222-4222-8222-222222222204', 'Nile Riad Boutique',
   'Corniche El Nil 21', 'Cairo', 'Egypt', 4, 'Garden City',
   'Boutique', 8.6, 193,
   'https://doop.design/photos/pexels/271624.jpeg?h=650&w=940',
   'Boutique hotel courtyard with palm trees in Cairo',
   '["Rooftop terrace", "Free Wi-Fi", "Restaurant"]'::jsonb, true)
ON CONFLICT (hotel_id) DO NOTHING;

INSERT INTO rooms
  (room_id, hotel_id, name, room_type, capacity, price_per_night,
   total_rooms, currency)
VALUES
  ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222201',
   'Deluxe Double', 'Deluxe', 2, 177, 6, 'USD'),
  ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222201',
   'Sea View Suite', 'Suite', 3, 289, 3, 'USD'),
  ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222202',
   'Executive Loft', 'Loft', 2, 240, 4, 'USD'),
  ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222202',
   'Deluxe Double', 'Deluxe', 2, 205, 5, 'USD'),
  ('44444444-4444-4444-8444-444444444405', '22222222-2222-4222-8222-222222222203',
   'Bosphorus Double', 'Deluxe', 2, 132, 8, 'USD'),
  ('44444444-4444-4444-8444-444444444406', '22222222-2222-4222-8222-222222222203',
   'Corner Suite', 'Suite', 4, 210, 2, 'USD'),
  ('44444444-4444-4444-8444-444444444407', '22222222-2222-4222-8222-222222222204',
   'Nile View Double', 'Deluxe', 2, 88, 7, 'USD')
ON CONFLICT (room_id) DO NOTHING;
