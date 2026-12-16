import type { CheckoutStepItem } from "../../../components/layout";
import { ROUTES } from "../../../router/routes";
import type { CabinClass } from "../../../types/common";
import type { FlightOffer } from "../../flights";
import type {
  BaggageOption,
  BaggageOptionId,
  BookingOptionId,
  BookingOptionItem,
  FareBundle,
  FareBundleId,
  FlightCheckoutDraft,
  FlightSegmentDirection,
  SeatMapCabinConfig,
  SeatMapItem,
  SeatSelectionEntry,
  SeatStatus,
  SeatTier,
  TravelerDetails,
} from "../types/flightCheckout.types";

const DRAFT_STORAGE_KEY = "travelista.flightCheckout.draft";

export const FLIGHT_CHECKOUT_STEPS: readonly CheckoutStepItem[] = [
  { stepNumber: 1, label: "Flight & bags", to: ROUTES.FLIGHT_CHECKOUT_FARE },
  { stepNumber: 2, label: "Seats", to: ROUTES.FLIGHT_CHECKOUT_SEATS },
  { stepNumber: 3, label: "Travellers", to: ROUTES.FLIGHT_CHECKOUT_TRAVELLERS },
  { stepNumber: 4, label: "Extras", to: ROUTES.FLIGHT_CHECKOUT_OPTIONS },
  { stepNumber: 5, label: "Review & pay", to: ROUTES.FLIGHT_CHECKOUT_REVIEW },
];

export const FARE_BUNDLES: readonly FareBundle[] = [
  {
    id: "basic",
    name: "Basic",
    description:
      "Personal item included · Changes not permitted · No checked baggage",
    highlight: "Best for light travel",
    priceDelta: 0,
  },
  {
    id: "standard",
    name: "Standard",
    badge: "Popular",
    description:
      "Cabin bag + personal item · 1 checked bag (23 kg) · Changes for a fee",
    priceDelta: 68,
  },
  {
    id: "flex",
    name: "Flex",
    description:
      "Cabin bag + personal item · 1 checked bag (23 kg) · Flexible changes · Priority support",
    priceDelta: 124,
  },
];

export const BAGGAGE_OPTIONS: readonly BaggageOption[] = [
  {
    id: "personal",
    name: "Personal item",
    description: "Fits under the seat · 40 × 30 × 15 cm",
    price: 0,
    includedByDefault: true,
  },
  {
    id: "cabin",
    name: "Cabin bag",
    description: "Overhead locker · Up to 8 kg",
    price: 32,
    priceUnit: "/ person",
  },
  {
    id: "checked",
    name: "Checked baggage",
    description: "Hold luggage · Up to 23 kg",
    price: 46,
    priceUnit: "/ bag",
  },
];

// The seeded catalogue places this flight one week out, so the fallback dates
// are relative too; otherwise a direct visit to the review page would show a
// past departure. Only the display fields are approximate - booking posts the
// real flight id and the backend prices the seats.
function fallbackTime(offsetDays: number, hour: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export const DEFAULT_CHECKOUT_FLIGHT: FlightOffer = {
  flight_id: "11111111-1111-4111-8111-111111111101",
  airline: "Turkish Airlines",
  flight_number: "TK 697",
  total_seats: 180,
  origin: "HBE",
  destination: "IST",
  originCity: "Alexandria",
  destinationCity: "Istanbul",
  departure_time: fallbackTime(7, 12),
  arrival_time: fallbackTime(7, 17),
  created_at: "2026-12-01T10:00:00Z",
  aircraft: "Airbus A321",
  stops: 0,
  durationLabel: "5h 00m",
  durationMinutes: 300,
  pricePerPerson: 293,
  currency: "USD",
  cabinClass: "Economy",
  baggageLabel: "Personal item included",
  hasCheckedBag: false,
  hasCabinBag: true,
  fareNote: "Flexible fare available",
  isFlexible: true,
};

const SAMPLE_TRAVELERS: readonly Omit<TravelerDetails, "index">[] = [
  {
    firstName: "Sarah",
    lastName: "Mansour",
    dateOfBirth: "1995-04-14",
    gender: "Female",
    nationality: "EG",
    documentType: "Passport",
    documentNumber: "A19482710",
    issuingCountry: "Egypt",
    expiryDate: "2030-08-22",
    issuedDate: "2020-08-23",
  },
  {
    firstName: "Omar",
    lastName: "Hassan",
    dateOfBirth: "1993-11-03",
    gender: "Male",
    nationality: "EG",
    documentType: "Passport",
    documentNumber: "A28491044",
    issuingCountry: "Egypt",
    expiryDate: "2031-03-15",
    issuedDate: "2021-03-16",
  },
];

export function createDefaultTravelers(count: number): TravelerDetails[] {
  return Array.from({ length: count }, (_, index) => {
    const sample = SAMPLE_TRAVELERS[index];
    if (sample) {
      return { index, ...sample };
    }
    return {
      index,
      firstName: `Traveller`,
      lastName: `${index + 1}`,
      dateOfBirth: "1996-06-15",
      gender: "Other / Unspecified",
      nationality: "EG",
      documentType: "Passport",
      documentNumber: `A300000${index + 1}`,
      issuingCountry: "Egypt",
      expiryDate: "2030-12-01",
      issuedDate: "2020-12-02",
    };
  });
}

export function createInitialFlightDraft(
  flight: FlightOffer = DEFAULT_CHECKOUT_FLIGHT,
  travelersCount = 2
): FlightCheckoutDraft {
  const baseFareTotal = flight.pricePerPerson * travelersCount;
  const taxesAndFees = Math.round(baseFareTotal * 0.11);

  return {
    flight,
    travelersCount,
    tripType: "round-trip",
    cabinClass: flight.cabinClass,
    fareBundleId: "basic",
    selectedBaggageIds: ["personal"],
    seatSelections: {
      outbound: [],
      return: [],
    },
    travelers: createDefaultTravelers(travelersCount),
    contactDetails: {
      email: "sarah.mansour@example.com",
      phone: "+20 100 234 5678",
    },
    selectedOptionIds: [],
    baseFareTotal,
    taxesAndFees,
  };
}

export const FLEXIBILITY_OPTIONS: readonly BookingOptionItem[] = [
  {
    id: "travel-protection",
    title: "Travel protection",
    description:
      "Support for eligible trip disruptions and covered emergencies. Terms, exclusions and limits apply.",
    price: 24,
    perPerson: true,
  },
  {
    id: "flexible-ticket",
    title: "Flexible ticket add-on",
    description:
      "More flexibility to change your travel dates, subject to the add-on conditions.",
    price: 39,
    perPerson: true,
  },
  {
    id: "priority-support",
    title: "Priority support",
    description: "Move your booking enquiry into a priority support queue.",
    price: 12,
    perPerson: false,
  },
];

export const ASSISTANCE_OPTIONS: readonly BookingOptionItem[] = [
  {
    id: "mobility-assistance",
    title: "Mobility assistance",
    description: "Request wheelchair or airport mobility support.",
    badgeLabel: "No added fee",
  },
  {
    id: "special-meal",
    title: "Special meal request",
    description: "Request a meal preference where the airline offers it.",
    badgeLabel: "Subject to airline",
  },
];

export function calculateBookingOptionsTotal(
  selectedOptionIds: readonly BookingOptionId[],
  travelersCount: number
): number {
  const allOptions = [...FLEXIBILITY_OPTIONS, ...ASSISTANCE_OPTIONS];
  return selectedOptionIds.reduce((sum, id) => {
    const option = allOptions.find((item) => item.id === id);
    if (!option || option.price === undefined) return sum;
    return sum + (option.perPerson ? option.price * travelersCount : option.price);
  }, 0);
}

export const SEAT_MAP_CABINS: readonly SeatMapCabinConfig[] = [
  {
    cabin: "Economy",
    label: "Economy",
    layoutLabel: "3–3",
    aircraft: "Airbus A320",
    groups: [
      ["A", "B", "C"],
      ["D", "E", "F"],
    ],
    rows: 8,
    categories: [
      { title: "Standard", subtitle: "Regular cabin seat", priceLabel: "$0" },
      {
        title: "Preferred",
        subtitle: "Front section / window",
        priceLabel: "$12",
      },
      {
        title: "Extra legroom",
        subtitle: "Exit row / bulkhead",
        priceLabel: "$28",
      },
    ],
  },
  {
    cabin: "Premium Economy",
    label: "Premium Economy",
    layoutLabel: "2–3–2",
    aircraft: "Boeing 787",
    groups: [
      ["A", "B"],
      ["C", "D", "E"],
      ["F", "G"],
    ],
    rows: 5,
    categories: [
      {
        title: "Standard",
        subtitle: "Premium cabin seat",
        priceLabel: "$24",
      },
      {
        title: "Preferred",
        subtitle: "Front section / window",
        priceLabel: "$36",
      },
      {
        title: "Extra legroom",
        subtitle: "Bulkhead row",
        priceLabel: "$48",
      },
    ],
  },
  {
    cabin: "Business",
    label: "Business Class",
    layoutLabel: "1–2–1",
    aircraft: "Airbus A330",
    groups: [["A"], ["D", "G"], ["K"]],
    rows: 4,
    categories: [
      {
        title: "Business suite",
        subtitle: "Lie-flat aisle access",
        priceLabel: "$85",
      },
      {
        title: "Preferred suite",
        subtitle: "Forward cabin",
        priceLabel: "$110",
      },
      {
        title: "Extra space",
        subtitle: "Bulkhead suite",
        priceLabel: "$125",
      },
    ],
  },
  {
    cabin: "First",
    label: "First Class",
    layoutLabel: "1–1–1",
    aircraft: "Boeing 777",
    groups: [["A"], ["E"], ["K"]],
    rows: 3,
    categories: [
      {
        title: "Private suite",
        subtitle: "Enclosed suite",
        priceLabel: "$180",
      },
      {
        title: "Window suite",
        subtitle: "Window-side privacy",
        priceLabel: "$220",
      },
      {
        title: "Bulkhead suite",
        subtitle: "Extra personal space",
        priceLabel: "$250",
      },
    ],
  },
];

function getSeatTier(cabin: CabinClass, row: number): SeatTier {
  if (cabin === "Economy") {
    if (row === 1) return "preferred";
    if (row === 7) return "extra";
    return "standard";
  }
  if (cabin === "Premium Economy") {
    if (row === 1) return "premium";
    if (row === 5) return "legroom";
    return "standard";
  }
  if (cabin === "Business") {
    if (row === 1) return "business";
    if (row === 4) return "legroom";
    return "standard";
  }
  return "suite";
}

function getSeatPrice(tier: SeatTier): number {
  switch (tier) {
    case "extra":
      return 28;
    case "legroom":
      return 48;
    case "suite":
      return 180;
    case "preferred":
      return 12;
    case "premium":
      return 24;
    case "business":
      return 85;
    case "standard":
    default:
      return 0;
  }
}

function getSeatStatus(
  segment: FlightSegmentDirection,
  row: number,
  col: string
): SeatStatus {
  const seed = segment === "outbound" ? 1 : 2;
  const code = col.charCodeAt(0);
  if ((row + code + seed) % 11 === 0) return "blocked";
  if ((row * 3 + code + seed) % 7 === 0) return "occupied";
  return "available";
}

export function generateCabinSeats(
  flightId: string,
  segment: FlightSegmentDirection,
  cabinConfig: SeatMapCabinConfig
): SeatMapItem[] {
  const seats: SeatMapItem[] = [];

  for (let row = 1; row <= cabinConfig.rows; row += 1) {
    for (const group of cabinConfig.groups) {
      for (const col of group) {
        const tier = getSeatTier(cabinConfig.cabin, row);
        const seatNumber = `${col}${row}`;
        seats.push({
          flight_seat_id: `${flightId}-${segment}-${cabinConfig.cabin}-${seatNumber}`,
          flight_id: flightId,
          seat_number: seatNumber,
          cabin_class: cabinConfig.cabin,
          price: getSeatPrice(tier),
          currency: "USD",
          row,
          column: col,
          status: getSeatStatus(segment, row, col),
          tier,
        });
      }
    }
  }

  return seats;
}

export function calculateSeatSelectionTotal(
  seatSelections: Record<FlightSegmentDirection, readonly SeatSelectionEntry[]>
): number {
  return [...seatSelections.outbound, ...seatSelections.return].reduce(
    (sum, entry) => sum + entry.price,
    0
  );
}

export function calculateFareExtrasTotal(
  fareBundleId: FareBundleId,
  selectedBaggageIds: readonly BaggageOptionId[],
  travelersCount: number
): number {
  const bundle = FARE_BUNDLES.find((b) => b.id === fareBundleId);
  const bundleCost = bundle ? bundle.priceDelta : 0;

  let baggageCost = 0;
  for (const id of selectedBaggageIds) {
    const option = BAGGAGE_OPTIONS.find((o) => o.id === id);
    if (!option || option.includedByDefault) continue;
    baggageCost +=
      option.id === "cabin" ? option.price * travelersCount : option.price;
  }

  return bundleCost + baggageCost;
}

export function saveFlightCheckoutDraft(draft: FlightCheckoutDraft): void {
  sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
}

export function loadFlightCheckoutDraft(): FlightCheckoutDraft | null {
  const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as FlightCheckoutDraft;
  } catch {
    return null;
  }
}
