import type { UUID } from "../../../types/common";
import type { User } from "../../../types/user";

export const BOOKING_FILTER_TABS = [
  "upcoming",
  "completed",
  "cancelled",
] as const;
export type BookingFilterTab = (typeof BOOKING_FILTER_TABS)[number];

export type BookingCategory = "flight" | "hotel";

export type BookingDisplayStatus =
  | "CONFIRMED"
  | "UPCOMING"
  | "COMPLETED"
  | "CANCELLED";

interface BaseBookingItem {
  id: UUID;
  category: BookingCategory;
  tab: BookingFilterTab;
  status: BookingDisplayStatus;
  reference: string;
  bookedOn: string;
  totalPaid: number;
  paymentStatusLabel: string;
}

export interface FlightBookingItem extends BaseBookingItem {
  category: "flight";
  tripLabel: string;
  airlineSubtitle: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  durationLabel: string;
  outboundLabel: string;
  departureLabel: string;
  returnLabel: string;
  passengersLabel: string;
  cabinLabel: string;
}

export interface HotelBookingItem extends BaseBookingItem {
  category: "hotel";
  nightsLabel: string;
  hotelSubtitle: string;
  imageSrc: string;
  imageAlt: string;
  locationLabel: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  guestsLabel: string;
  roomLabel: string;
  mealPlanLabel: string;
  cancellationLabel: string;
}

export type BookingRecord = FlightBookingItem | HotelBookingItem;

export interface PastBookingSummary {
  id: UUID;
  title: string;
  subtitle: string;
  amount: number;
  statusLabel: string;
}

export interface BookingStatsGridProps {
  upcomingCount: number;
  flightCount: number;
  hotelCount: number;
}

export interface BookingCardProps {
  booking: BookingRecord;
  onViewDocument: (booking: BookingRecord) => void;
  onManage: (booking: BookingRecord) => void;
}

export interface RecentlyCompletedListProps {
  items: readonly PastBookingSummary[];
  onViewAllHistory: () => void;
}

export interface BookingsSidebarProps {
  user: User | null;
  savedTravellersCount: number;
  onManageProfile: () => void;
  onContactSupport: () => void;
}
