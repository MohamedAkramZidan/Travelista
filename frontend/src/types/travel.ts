import type {
  CabinClass,
  CurrencyCode,
  ISODateString,
  ISODateTimeString,
  UUID,
} from "./common";

/**
 * Schema-aligned Airport entity (matches migrations/init_schema.sql `airports` table).
 */
export interface Airport {
  iata_code: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
}

/**
 * Schema-aligned Flight entity (matches migrations/init_schema.sql `flights` table).
 */
export interface Flight {
  flight_id: UUID;
  airline: string;
  flight_number: string;
  total_seats: number;
  origin: string;
  destination: string;
  departure_time: ISODateTimeString;
  arrival_time: ISODateTimeString;
  created_at: ISODateTimeString;
}

/**
 * Schema-aligned Flight_Seat entity (matches migrations/init_schema.sql `flight_seats` table).
 */
export interface FlightSeat {
  flight_seat_id: UUID;
  flight_id: UUID;
  seat_number: string;
  cabin_class: CabinClass;
  price: number;
  currency: CurrencyCode;
}

export interface TravelerCounts {
  adults: number;
  children: number;
  infants: number;
}

export interface FlightSearchQuery {
  origin: string;
  destination: string;
  departureDate: ISODateString;
  returnDate: ISODateString | null;
  travelers: TravelerCounts;
  cabinClass: CabinClass;
}

export interface StayOccupancy {
  adults: number;
  children: number;
  rooms: number;
}

export interface StaySearchQuery {
  destination: string;
  checkIn: ISODateString;
  checkOut: ISODateString | null;
  occupancy: StayOccupancy;
}

/**
 * Schema-aligned Hotel entity (matches migrations/init_schema.sql `hotels` table).
 */
export interface Hotel {
  hotel_id: UUID;
  name: string;
  street: string;
  city: string;
  country: string;
}

/**
 * Schema-aligned Room entity (matches migrations/init_schema.sql `rooms` table).
 */
export interface Room {
  room_id: UUID;
  hotel_id: UUID;
  name: string;
  room_type: string | null;
  capacity: number;
  price_per_night: number;
  total_rooms: number;
  currency: CurrencyCode;
}
