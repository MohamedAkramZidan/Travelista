import type { CheckoutStepItem } from "../../../components/layout";
import { ROUTES } from "../../../router/routes";
import type { StaySearchQuery } from "../../../types/travel";
import type { HotelListing } from "../../hotels";
import type {
  StayCheckoutDraft,
  StayExtraOption,
  StayExtraOptionId,
} from "../types/stayCheckout.types";

const STAY_DRAFT_STORAGE_KEY = "travelista.stayCheckout.draft";

export const STAY_CHECKOUT_STEPS: readonly CheckoutStepItem[] = [
  { stepNumber: 1, label: "Room & dates", to: ROUTES.HOTELS },
  { stepNumber: 2, label: "Guest details", to: ROUTES.STAY_CHECKOUT_GUEST },
  { stepNumber: 3, label: "Stay options", to: ROUTES.STAY_CHECKOUT_OPTIONS },
  { stepNumber: 4, label: "Review & pay", to: ROUTES.STAY_CHECKOUT_REVIEW },
];

// Placeholder used only when the review page is opened without a draft; the
// booking endpoint rejects it, which is the correct outcome.
export const DEFAULT_STAY_HOTEL: HotelListing = {
  hotel_id: "",
  name: "Select a hotel",
  street: "",
  city: "",
  country: "",
  neighbourhood: "",
  starRating: 3,
  propertyType: "Hotels",
  reviewScore: 0,
  reviewLabel: "",
  reviewCount: 0,
  imageSrc: "",
  imageAlt: "",
  amenities: [],
  facilities: [],
  freeCancellation: false,
  availabilityNote: "",
  pricePerNight: 0,
  currency: "USD",
};

function defaultDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function getNightsCount(start: string, end: string | null): number {
  if (!end) return 7;
  const s = new Date(`${start}T00:00:00`).getTime();
  const e = new Date(`${end}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 7;
  return Math.round((e - s) / 86400000);
}

export function createInitialStayDraft(
  hotel: HotelListing = DEFAULT_STAY_HOTEL,
  searchState?: StaySearchQuery
): StayCheckoutDraft {
  const checkIn = searchState?.checkIn ?? defaultDate(7);
  const checkOut = searchState?.checkOut ?? defaultDate(10);
  const nights = getNightsCount(checkIn, checkOut);
  const adults = searchState?.occupancy.adults ?? 2;
  const children = searchState?.occupancy.children ?? 0;
  const rooms = searchState?.occupancy.rooms ?? 1;
  const roomRateTotal = hotel.pricePerNight * nights * rooms;
  const taxesAndFees = Math.round(roomRateTotal * 0.08);

  return {
    hotel,
    roomName: "Deluxe Double",
    checkIn,
    checkOut,
    nights,
    adults,
    children,
    rooms,
    roomRateTotal,
    taxesAndFees,
    leadGuest: {
      firstName: "Sarah",
      lastName: "Mansour",
      email: "sarah.mansour@example.com",
      phone: "+20 100 234 5678",
      nationality: "Egyptian",
      countryOfResidence: "Egypt",
    },
    additionalGuests:
      adults > 1
        ? Array.from({ length: adults - 1 }, (_, i) => ({
            index: i + 1,
            fullName: i === 0 ? "Omar Hassan" : `Guest ${i + 2}`,
            roleLabel: "Adult",
          }))
        : [],
    arrivalTime: "Between 14:00 and 15:00",
    selectedRoomId: "deluxe-double",
    selectedExtraIds: [],
    specialRequests: "",
  };
}

export const STAY_EXTRA_OPTIONS: readonly StayExtraOption[] = [
  {
    id: "breakfast",
    title: "Daily breakfast for all guests",
    description: "Buffet breakfast included for every morning of your stay.",
    price: 42,
  },
  {
    id: "half-board",
    title: "Half-board meal plan",
    description: "Daily breakfast and evening dinner at the property restaurant.",
    price: 96,
  },
  {
    id: "full-board",
    title: "Full-board meal plan",
    description: "Breakfast, lunch, and dinner included throughout your stay.",
    price: 148,
  },
  {
    id: "late-checkout",
    title: "Late check-out",
    description: "Extend your departure until 15:00, subject to availability.",
    price: 18,
  },
  {
    id: "spa-access",
    title: "Spa & wellness access",
    description: "Unlimited access to sauna, steam room, and indoor pool.",
    price: 28,
  },
];

export function calculateStayExtrasTotal(
  selectedExtraIds: readonly StayExtraOptionId[]
): number {
  return selectedExtraIds.reduce((sum, id) => {
    const option = STAY_EXTRA_OPTIONS.find((item) => item.id === id);
    return sum + (option ? option.price : 0);
  }, 0);
}

export function saveStayCheckoutDraft(draft: StayCheckoutDraft): void {
  sessionStorage.setItem(STAY_DRAFT_STORAGE_KEY, JSON.stringify(draft));
}

export function loadStayCheckoutDraft(): StayCheckoutDraft | null {
  const raw = sessionStorage.getItem(STAY_DRAFT_STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as StayCheckoutDraft;
  } catch {
    return null;
  }
}
