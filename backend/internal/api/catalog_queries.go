package api

var flightSelect = `
	SELECT
		f.flight_id::string AS flight_id,
		f.airline,
		f.flight_number,
		f.total_seats,
		f.origin,
		o.city AS origin_city,
		o.name AS origin_name,
		f.destination,
		d.city AS destination_city,
		d.name AS destination_name,
		f.departure_time,
		f.arrival_time,
		f.aircraft,
		f.stops,
		COALESCE((SELECT MIN(s.price) FROM flight_seats s WHERE s.flight_id = f.flight_id), 0) AS price_from,
		COALESCE((SELECT MIN(s.currency) FROM flight_seats s WHERE s.flight_id = f.flight_id), 'USD') AS currency,
		(SELECT count(*) FROM flight_seats s WHERE s.flight_id = f.flight_id)
		- (SELECT count(*) FROM flight_bookings fb
		     JOIN flight_seats s2 ON s2.flight_seat_id = fb.flight_seat_id
		     WHERE s2.flight_id = f.flight_id AND ` + activeBookings("fb") + `) AS seats_available
	FROM flights f
	JOIN airports o ON o.iata_code = f.origin
	JOIN airports d ON d.iata_code = f.destination
`

const hotelSelect = `
	SELECT h.hotel_id, h.name, h.street, h.city, h.country, h.star_rating,
	       h.neighbourhood, h.property_type, h.review_score, h.review_count,
	       h.image_src, h.image_alt, h.facilities, h.free_cancellation,
	       COALESCE((SELECT MIN(r.price_per_night) FROM rooms r WHERE r.hotel_id = h.hotel_id), 0) AS price_from,
	       COALESCE((SELECT MIN(r.currency) FROM rooms r WHERE r.hotel_id = h.hotel_id), 'USD') AS currency,
	       (SELECT count(*) FROM rooms r WHERE r.hotel_id = h.hotel_id) AS room_types
	FROM hotels h
`
