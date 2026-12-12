import { MOCK_AIRPORTS } from "../../home/services/homeService";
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

export const MOCK_FLIGHT_OFFERS: readonly FlightOffer[] = [
  {
    flight_id: "11111111-1111-4111-8111-111111111101",
    airline: "Turkish Airlines",
    flight_number: "TK 697",
    total_seats: 180,
    origin: "HBE",
    destination: "IST",
    originCity: "Alexandria",
    destinationCity: "Istanbul",
    departure_time: "2026-12-18T03:40:00Z",
    arrival_time: "2026-12-18T09:15:00Z",
    created_at: "2026-12-01T10:00:00Z",
    aircraft: "Airbus A321",
    stops: 1,
    connectionCity: "Istanbul Sabiha",
    durationLabel: "5h 35m",
    durationMinutes: 335,
    pricePerPerson: 286,
    currency: "USD",
    cabinClass: "Economy",
    baggageLabel: "23 kg checked",
    hasCheckedBag: true,
    hasCabinBag: true,
    fareNote: "Flexible fare available",
    isFlexible: true,
    badgeLabel: "BEST MATCH",
    badgeTone: "success",
  },
  {
    flight_id: "11111111-1111-4111-8111-111111111102",
    airline: "EgyptAir",
    flight_number: "MS 737",
    total_seats: 162,
    origin: "HBE",
    destination: "IST",
    originCity: "Alexandria",
    destinationCity: "Istanbul",
    departure_time: "2026-12-18T08:10:00Z",
    arrival_time: "2026-12-18T14:20:00Z",
    created_at: "2026-12-01T10:00:00Z",
    aircraft: "Boeing 737-800",
    stops: 1,
    connectionCity: "Cairo",
    durationLabel: "6h 10m",
    durationMinutes: 370,
    pricePerPerson: 312,
    currency: "USD",
    cabinClass: "Economy",
    baggageLabel: "23 kg checked",
    hasCheckedBag: true,
    hasCabinBag: true,
    fareNote: "Seat selection available",
    isFlexible: true,
    badgeLabel: "GOOD VALUE",
    badgeTone: "blue",
  },
  {
    flight_id: "11111111-1111-4111-8111-111111111103",
    airline: "Aegean Airlines",
    flight_number: "A3 933",
    total_seats: 174,
    origin: "HBE",
    destination: "IST",
    originCity: "Alexandria",
    destinationCity: "Istanbul",
    departure_time: "2026-12-18T16:55:00Z",
    arrival_time: "2026-12-19T00:15:00Z",
    created_at: "2026-12-01T10:00:00Z",
    aircraft: "Airbus A320",
    stops: 1,
    connectionCity: "Athens",
    durationLabel: "7h 20m",
    durationMinutes: 440,
    pricePerPerson: 348,
    currency: "USD",
    cabinClass: "Economy",
    baggageLabel: "8 kg cabin only",
    hasCheckedBag: false,
    hasCabinBag: true,
    fareNote: "Standard fare conditions",
    isFlexible: false,
    badgeLabel: "POPULAR ROUTE",
    badgeTone: "neutral",
    arrivalDayOffset: 1,
  },
  {
    flight_id: "11111111-1111-4111-8111-111111111104",
    airline: "Turkish Airlines",
    flight_number: "TK 699",
    total_seats: 180,
    origin: "HBE",
    destination: "IST",
    originCity: "Alexandria",
    destinationCity: "Istanbul",
    departure_time: "2026-12-18T11:20:00Z",
    arrival_time: "2026-12-18T13:35:00Z",
    created_at: "2026-12-01T10:00:00Z",
    aircraft: "Airbus A321neo",
    stops: 0,
    durationLabel: "2h 15m",
    durationMinutes: 135,
    pricePerPerson: 394,
    currency: "USD",
    cabinClass: "Economy",
    baggageLabel: "23 kg checked",
    hasCheckedBag: true,
    hasCabinBag: true,
    fareNote: "Nonstop · Flexible fare available",
    isFlexible: true,
    badgeLabel: "FASTEST",
    badgeTone: "blue",
  },
  {
    flight_id: "11111111-1111-4111-8111-111111111105",
    airline: "EgyptAir",
    flight_number: "MS 739",
    total_seats: 162,
    origin: "HBE",
    destination: "DXB",
    originCity: "Alexandria",
    destinationCity: "Dubai",
    departure_time: "2026-12-18T10:05:00Z",
    arrival_time: "2026-12-18T16:15:00Z",
    created_at: "2026-12-01T10:00:00Z",
    aircraft: "Boeing 737-800",
    stops: 1,
    connectionCity: "Cairo",
    durationLabel: "4h 10m",
    durationMinutes: 250,
    pricePerPerson: 365,
    currency: "USD",
    cabinClass: "Economy",
    baggageLabel: "23 kg checked",
    hasCheckedBag: true,
    hasCabinBag: true,
    fareNote: "Flexible fare available",
    isFlexible: true,
    badgeLabel: "BEST MATCH",
    badgeTone: "success",
  },
];

function getDepartureWindow(isoTime: string): DepartureTimeWindow {
  const hour = new Date(isoTime).getUTCHours();
  if (hour >= 5 && hour < 9) return "early-morning";
  if (hour >= 9 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return "evening";
}

export function getFlightAirports() {
  return MOCK_AIRPORTS;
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
