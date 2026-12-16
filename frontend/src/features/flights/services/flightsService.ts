import { api } from "../../../lib/http";
import type { Airport } from "../../../types/travel";
import type {
  DepartureTimeWindow,
  FlightFilterState,
  FlightOffer,
  FlightSearchFormState,
  FlightSortOption,
} from "../types/flights.types";

export const DEFAULT_FLIGHT_FILTERS: FlightFilterState = {
  maxPrice: 900,
  stops: [],
  departureWindows: [],
  airlines: [],
  checkedBagIncluded: false,
  cabinBagIncluded: false,
};

interface BackendFlight {
  flight_id: string;
  airline: string;
  flight_number: string;
  total_seats: number;
  origin: string;
  origin_city: string;
  origin_name: string;
  destination: string;
  destination_city: string;
  destination_name: string;
  departure_time: string;
  arrival_time: string;
  aircraft: string | null;
  stops: number;
  price_from: number;
  currency: string;
  seats_available: number;
}

function mapFlight(row: BackendFlight): FlightOffer {
  const departure = new Date(row.departure_time);
  const arrival = new Date(row.arrival_time);
  const durationMinutes = Math.max(
    0,
    Math.round((arrival.getTime() - departure.getTime()) / 60000)
  );
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;

  return {
    flight_id: row.flight_id,
    airline: row.airline,
    flight_number: row.flight_number,
    total_seats: row.total_seats,
    origin: row.origin,
    destination: row.destination,
    departure_time: row.departure_time,
    arrival_time: row.arrival_time,
    created_at: row.departure_time,
    originCity: row.origin_city,
    destinationCity: row.destination_city,
    aircraft: row.aircraft ?? "Aircraft",
    stops: row.stops,
    durationLabel: `${hours}h ${String(minutes).padStart(2, "0")}m`,
    durationMinutes,
    pricePerPerson: row.price_from,
    currency: row.currency as FlightOffer["currency"],
    cabinClass: "Economy",
    baggageLabel: "Cabin bag included",
    hasCheckedBag: false,
    hasCabinBag: true,
    fareNote: `${row.seats_available} seat${row.seats_available === 1 ? "" : "s"} left`,
    isFlexible: false,
    badgeLabel: row.stops === 0 ? "NONSTOP" : undefined,
    badgeTone: row.stops === 0 ? "success" : undefined,
  };
}

export async function fetchAirports(): Promise<Airport[]> {
  const result = await api.get<Airport[]>("/api/v1/airports", { auth: false });
  return result.data;
}

export interface FlightSearchResult {
  offers: FlightOffer[];
  total: number;
  totalPages: number;
  page: number;
  limit: number;
}

export interface FlightQuery {
  origin?: string;
  destination?: string;
  departureDate?: string;
  cabinClass?: string;
  page?: number;
  limit?: number;
}

export async function fetchFlights(query: FlightQuery = {}): Promise<FlightSearchResult> {
  const params = new URLSearchParams();
  if (query.origin) params.set("origin", query.origin);
  if (query.destination) params.set("destination", query.destination);
  if (query.departureDate) params.set("departure_date", query.departureDate);
  params.set("page", String(query.page ?? 1));
  params.set("limit", String(query.limit ?? 50));

  const result = await api.get<BackendFlight[]>(
    `/api/v1/flights?${params.toString()}`,
    { auth: false }
  );
  return {
    offers: result.data.map(mapFlight),
    total: result.meta?.total ?? result.data.length,
    totalPages: result.meta?.totalPages ?? 1,
    page: result.meta?.page ?? 1,
    limit: result.meta?.limit ?? result.data.length,
  };
}

function getDepartureWindow(iso: string): DepartureTimeWindow {
  const hour = new Date(iso).getHours();
  if (hour < 6) return "early-morning";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

export function filterAndSortFlights(
  offers: readonly FlightOffer[],
  search: FlightSearchFormState,
  filters: FlightFilterState,
  sortBy: FlightSortOption
): FlightOffer[] {
  const routeMatches = offers.filter((offer) => {
    if (search.origin && offer.origin !== search.origin) return false;
    if (search.destination && offer.destination !== search.destination) {
      return false;
    }
    return true;
  });

  const baseList = routeMatches.length > 0 ? routeMatches : offers;

  const filtered = baseList.filter((offer) => {
    if (search.directOnly && offer.stops > 0) return false;
    if (filters.maxPrice < 900 && offer.pricePerPerson > filters.maxPrice) {
      return false;
    }
    if (filters.stops.length > 0) {
      const normalizedStop = offer.stops >= 2 ? 2 : offer.stops;
      if (!filters.stops.includes(normalizedStop)) return false;
    }
    if (filters.departureWindows.length > 0) {
      const win = getDepartureWindow(offer.departure_time);
      if (!filters.departureWindows.includes(win)) return false;
    }
    if (
      filters.airlines.length > 0 &&
      !filters.airlines.includes(offer.airline)
    ) {
      return false;
    }
    if (filters.checkedBagIncluded && !offer.hasCheckedBag) return false;
    if (filters.cabinBagIncluded && !offer.hasCabinBag) return false;
    return true;
  });

  const sorted = [...filtered];
  switch (sortBy) {
    case "price-asc":
      sorted.sort((a, b) => a.pricePerPerson - b.pricePerPerson);
      break;
    case "duration-asc":
      sorted.sort((a, b) => a.durationMinutes - b.durationMinutes);
      break;
    case "departure-asc":
      sorted.sort((a, b) => a.departure_time.localeCompare(b.departure_time));
      break;
    case "recommended":
    default:
      break;
  }

  return sorted;
}
