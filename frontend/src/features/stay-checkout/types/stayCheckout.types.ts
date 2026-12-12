import type { ISODateString } from "../../../types/common";
import type { HotelListing } from "../../hotels/types/hotels.types";

export interface LeadGuestDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  countryOfResidence: string;
}

export type LeadGuestFieldErrors = Partial<
  Record<keyof LeadGuestDetails, string>
>;

export interface AdditionalGuest {
  index: number;
  fullName: string;
  roleLabel: string;
}

export type StayRoomOptionId =
  | "deluxe-double"
  | "sea-view-suite"
  | "executive-loft";

export type StayExtraOptionId =
  | "breakfast"
  | "half-board"
  | "full-board"
  | "late-checkout"
  | "spa-access";

export interface StayExtraOption {
  id: StayExtraOptionId;
  title: string;
  description: string;
  price: number;
}

export interface StayCheckoutDraft {
  hotel: HotelListing;
  roomName: string;
  checkIn: ISODateString;
  checkOut: ISODateString;
  nights: number;
  adults: number;
  children: number;
  rooms: number;
  roomRateTotal: number;
  taxesAndFees: number;
  leadGuest: LeadGuestDetails;
  additionalGuests: readonly AdditionalGuest[];
  arrivalTime: string;
  selectedRoomId: StayRoomOptionId;
  selectedExtraIds: readonly StayExtraOptionId[];
  specialRequests: string;
}

export interface LeadGuestFormPanelProps {
  leadGuest: LeadGuestDetails;
  errors: LeadGuestFieldErrors;
  onChange: <K extends keyof LeadGuestDetails>(
    field: K,
    value: LeadGuestDetails[K]
  ) => void;
}

export interface StayingGuestsPanelProps {
  leadGuestName: string;
  adultsCount: number;
  additionalGuests: readonly AdditionalGuest[];
  arrivalTime: string;
  onUpdateAdditionalGuest: (index: number, fullName: string) => void;
  onChangeArrivalTime: (value: string) => void;
}

export interface StaySummarySidebarProps {
  draft: StayCheckoutDraft;
  extrasTotal?: number;
  ctaLabel: string;
  disclaimerText?: string;
  onContinue: () => void;
  onPreviewError?: () => void;
}

export interface RoomPolicyPanelProps {
  roomName: string;
  adultsCount: number;
  checkIn: ISODateString;
  checkOut: ISODateString;
}

export interface StayExtrasPanelProps {
  options: readonly StayExtraOption[];
  selectedIds: readonly StayExtraOptionId[];
  onToggle: (id: StayExtraOptionId) => void;
}

export interface SpecialRequestsPanelProps {
  value: string;
  onChange: (value: string) => void;
}

export interface StayReviewPanelProps {
  draft: StayCheckoutDraft;
}

export interface GuestSummaryPanelProps {
  leadGuest: LeadGuestDetails;
  additionalGuests: readonly AdditionalGuest[];
  onEditGuests: () => void;
}
