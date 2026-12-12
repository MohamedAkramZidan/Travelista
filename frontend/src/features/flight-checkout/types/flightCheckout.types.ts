import type { CabinClass, ISODateString, UUID } from "../../../types/common";
import type { FlightSeat } from "../../../types/travel";
import type { FlightOffer, TripType } from "../../flights/types/flights.types";

export const FARE_BUNDLE_IDS = ["basic", "standard", "flex"] as const;
export type FareBundleId = (typeof FARE_BUNDLE_IDS)[number];

export interface FareBundle {
  id: FareBundleId;
  name: string;
  badge?: string;
  description: string;
  highlight?: string;
  priceDelta: number;
}

export const BAGGAGE_OPTION_IDS = ["personal", "cabin", "checked"] as const;
export type BaggageOptionId = (typeof BAGGAGE_OPTION_IDS)[number];

export interface BaggageOption {
  id: BaggageOptionId;
  name: string;
  description: string;
  price: number;
  priceUnit?: string;
  includedByDefault?: boolean;
}

export type FlightSegmentDirection = "outbound" | "return";

export type SeatStatus = "available" | "occupied" | "blocked";

export type SeatTier =
  | "standard"
  | "preferred"
  | "extra"
  | "legroom"
  | "premium"
  | "business"
  | "suite";

export interface SeatMapItem extends FlightSeat {
  row: number;
  column: string;
  status: SeatStatus;
  tier: SeatTier;
}

export interface SeatSelectionEntry {
  flight_seat_id: UUID;
  seat_number: string;
  cabin_class: CabinClass;
  travelerIndex: number;
  travelerLabel: string;
  price: number;
  tier: SeatTier;
}

export interface SeatCategoryInfo {
  title: string;
  subtitle: string;
  priceLabel: string;
}

export interface SeatMapCabinConfig {
  cabin: CabinClass;
  label: string;
  layoutLabel: string;
  aircraft: string;
  groups: readonly (readonly string[])[];
  rows: number;
  categories: readonly SeatCategoryInfo[];
}

export type PassengerGender =
  | ""
  | "Male"
  | "Female"
  | "Other / Unspecified";

export type DocumentType = "Passport" | "National ID";

export interface TravelerDetails {
  index: number;
  firstName: string;
  lastName: string;
  dateOfBirth: ISODateString;
  gender: PassengerGender;
  nationality: string;
  documentType: DocumentType;
  documentNumber: string;
  issuingCountry: string;
  expiryDate: ISODateString;
  issuedDate: ISODateString;
}

export interface ContactDetails {
  email: string;
  phone: string;
}

export type TravelerFieldErrors = Partial<Record<keyof TravelerDetails, string>>;
export type ContactFieldErrors = Partial<Record<keyof ContactDetails, string>>;

export const BOOKING_OPTION_IDS = [
  "travel-protection",
  "flexible-ticket",
  "priority-support",
  "mobility-assistance",
  "special-meal",
] as const;
export type BookingOptionId = (typeof BOOKING_OPTION_IDS)[number];

export interface BookingOptionItem {
  id: BookingOptionId;
  title: string;
  description: string;
  price?: number;
  perPerson?: boolean;
  badgeLabel?: string;
}

export interface FlightCheckoutDraft {
  flight: FlightOffer;
  travelersCount: number;
  tripType: TripType;
  cabinClass: CabinClass;
  fareBundleId: FareBundleId;
  selectedBaggageIds: readonly BaggageOptionId[];
  seatSelections: Record<FlightSegmentDirection, readonly SeatSelectionEntry[]>;
  travelers: readonly TravelerDetails[];
  contactDetails: ContactDetails;
  selectedOptionIds: readonly BookingOptionId[];
  baseFareTotal: number;
  taxesAndFees: number;
}

export interface FareBundleSelectorProps {
  bundles: readonly FareBundle[];
  selectedBundleId: FareBundleId;
  travelersCount: number;
  onSelectBundle: (bundleId: FareBundleId) => void;
}

export interface BaggageSelectorProps {
  options: readonly BaggageOption[];
  selectedIds: readonly BaggageOptionId[];
  onToggleOption: (optionId: BaggageOptionId) => void;
}

export interface TripSummarySidebarProps {
  flight: FlightOffer;
  travelersCount: number;
  tripType: TripType;
  cabinClass: CabinClass;
  baseFareTotal: number;
  taxesAndFees: number;
  extrasTotal: number;
  extrasLabel?: string;
  displaySegment?: FlightSegmentDirection;
  ctaLabel: string;
  disclaimerText?: string;
  onContinue: () => void;
  onPreviewError?: () => void;
}

export interface SegmentCabinSelectorProps {
  flight: FlightOffer;
  tripType: TripType;
  activeSegment: FlightSegmentDirection;
  activeCabin: CabinClass;
  aircraftName: string;
  cabinConfigs: readonly SeatMapCabinConfig[];
  onSelectSegment: (segment: FlightSegmentDirection) => void;
  onSelectCabin: (cabin: CabinClass) => void;
}

export interface SeatMapPanelProps {
  cabinConfig: SeatMapCabinConfig;
  activeSegment: FlightSegmentDirection;
  seats: readonly SeatMapItem[];
  segmentSelections: readonly SeatSelectionEntry[];
  onToggleSeat: (seat: SeatMapItem) => void;
}

export interface SeatTravelerSelectorProps {
  travelerLabels: readonly string[];
  activeTravelerIndex: number;
  segmentSelections: readonly SeatSelectionEntry[];
  onSelectTraveler: (index: number) => void;
  onBack: () => void;
  onContinue: () => void;
}

export interface TravellerFormPanelProps {
  traveler: TravelerDetails;
  travelers: readonly TravelerDetails[];
  activeIndex: number;
  isPrimary: boolean;
  errors: TravelerFieldErrors;
  onSelectTraveler: (index: number) => void;
  onChange: <K extends keyof TravelerDetails>(
    field: K,
    value: TravelerDetails[K]
  ) => void;
}

export interface ContactDetailsPanelProps {
  contact: ContactDetails;
  errors: ContactFieldErrors;
  onChange: <K extends keyof ContactDetails>(
    field: K,
    value: ContactDetails[K]
  ) => void;
}

export interface AdditionalTravellersPanelProps {
  travelers: readonly TravelerDetails[];
  activeIndex: number;
  showMissingAlert?: boolean;
  onSelectTraveler: (index: number) => void;
}

export interface BookingOptionsPanelProps {
  title: string;
  subtitle: string;
  options: readonly BookingOptionItem[];
  selectedIds: readonly BookingOptionId[];
  onToggle: (id: BookingOptionId) => void;
}

export interface FlightReviewPanelProps {
  flight: FlightOffer;
  fareLabel: string;
  baggageLabel: string;
  seatsLabel: string;
}

export interface TravellerSummaryPanelProps {
  travelers: readonly TravelerDetails[];
  contactEmail: string;
  onEditTravellers: () => void;
}
