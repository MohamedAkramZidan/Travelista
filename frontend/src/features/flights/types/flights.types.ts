import type {
  CabinClass,
  CurrencyCode,
  ISODateString,
} from "../../../types/common";
import type {
  Airport,
  Flight,
  TravelerCounts,
} from "../../../types/travel";

export const TRIP_TYPES = ["round-trip", "one-way", "multi-city"] as const;
export type TripType = (typeof TRIP_TYPES)[number];

export const DEPARTURE_TIME_WINDOWS = [
  "early-morning",
  "morning",
  "afternoon",
  "evening",
] as const;
export type DepartureTimeWindow = (typeof DEPARTURE_TIME_WINDOWS)[number];

export const FLIGHT_SORT_OPTIONS = [
  "recommended",
  "price-asc",
  "duration-asc",
  "departure-asc",
] as const;
export type FlightSortOption = (typeof FLIGHT_SORT_OPTIONS)[number];

export type FlightBadgeTone = "success" | "blue" | "neutral";

export interface FlightOffer extends Flight {
  originCity: string;
  destinationCity: string;
  aircraft: string;
  stops: number;
  connectionCity?: string;
  durationLabel: string;
  durationMinutes: number;
  pricePerPerson: number;
  currency: CurrencyCode;
  cabinClass: CabinClass;
  baggageLabel: string;
  hasCheckedBag: boolean;
  hasCabinBag: boolean;
  fareNote: string;
  isFlexible: boolean;
  badgeLabel?: string;
  badgeTone?: FlightBadgeTone;
  arrivalDayOffset?: number;
}

export interface FlightSearchFormState {
  tripType: TripType;
  directOnly: boolean;
  origin: string;
  destination: string;
  departureDate: ISODateString;
  returnDate: ISODateString | null;
  travelers: TravelerCounts;
  cabinClass: CabinClass;
}

export interface FlightFilterState {
  maxPrice: number;
  stops: readonly number[];
  departureWindows: readonly DepartureTimeWindow[];
  airlines: readonly string[];
  checkedBagIncluded: boolean;
  cabinBagIncluded: boolean;
}

export interface FlightSearchPanelProps {
  airports: readonly Airport[];
  searchState: FlightSearchFormState;
  onUpdateSearch: <K extends keyof FlightSearchFormState>(
    field: K,
    value: FlightSearchFormState[K]
  ) => void;
  onSwapAirports: () => void;
  onSearch: () => void;
}

export interface FlightFiltersSidebarProps {
  filters: FlightFilterState;
  availableAirlines: readonly { name: string; count: number }[];
  stopCounts: { nonstop: number; oneStop: number; twoPlusStops: number };
  onChangeFilters: (next: FlightFilterState) => void;
  onReset: () => void;
}

export interface FlightResultCardProps {
  flight: FlightOffer;
  tripType: TripType;
  onSelect: (flight: FlightOffer) => void;
}

export interface FlightResultsListProps {
  flights: readonly FlightOffer[];
  destinationCity: string;
  dateSummary: string;
  travelerSummary: string;
  sortBy: FlightSortOption;
  onChangeSort: (sort: FlightSortOption) => void;
  onSelectFlight: (flight: FlightOffer) => void;
  onEditSearch: () => void;
}
