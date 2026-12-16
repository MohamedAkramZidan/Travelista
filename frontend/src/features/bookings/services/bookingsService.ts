import { api } from "../../../lib/http";
import type {
  BookingFilterTab,
  BookingRecord,
  PastBookingSummary,
} from "../types/bookings.types";

interface BackendBooking {
  id: string;
  category: "flight" | "hotel";
  status: string;
  tab: BookingFilterTab;
  reference: string;
  booked_on: string;
  total_paid: number;
  currency: string;
  title: string;
  subtitle: string;
  start?: string;
  end?: string;
  details?: Record<string, unknown>;
}

const STATUS_LABELS: Record<string, BookingRecord["status"]> = {
  confirmed: "CONFIRMED",
  held: "UPCOMING",
  cancelled: "CANCELLED",
  expired: "CANCELLED",
};

function formatDate(value: string | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value: unknown): string {
  if (typeof value !== "string") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapBooking(row: BackendBooking): BookingRecord {
  const status = STATUS_LABELS[row.status] ?? "UPCOMING";
  const tab = row.tab;
  const details = row.details ?? {};
  const bookedOn = formatDate(row.booked_on);

  if (row.category === "flight") {
    return {
      id: row.id,
      category: "flight",
      tab,
      status,
      reference: row.reference,
      bookedOn,
      totalPaid: row.total_paid,
      paymentStatusLabel: status === "CANCELLED" ? "Refunded" : "✓ Payment completed",
      tripLabel: "Flight",
      airlineSubtitle: `${String(details.airline ?? row.title)} · ${String(details.seat_number ?? "")}`.trim(),
      originCode: String(details.origin ?? ""),
      originCity: String(details.origin ?? ""),
      destinationCode: String(details.destination ?? ""),
      destinationCity: String(details.destination ?? ""),
      durationLabel: "",
      outboundLabel: formatDateTime(details.departure),
      departureLabel: formatDateTime(details.departure),
      returnLabel: "",
      passengersLabel: String(details.passenger ?? "1 traveller"),
      cabinLabel: "Economy",
    };
  }

  return {
    id: row.id,
    category: "hotel",
    tab,
    status,
    reference: row.reference,
    bookedOn,
    totalPaid: row.total_paid,
    paymentStatusLabel: status === "CANCELLED" ? "Refunded" : "✓ Paid in full",
    nightsLabel: `Hotel · ${String(details.check_in ?? "")} – ${String(details.check_out ?? "")}`,
    hotelSubtitle: row.title,
    imageSrc: "https://doop.design/photos/pexels/7031731.jpeg?h=260&w=340",
    imageAlt: row.title,
    locationLabel: row.subtitle,
    hotelName: String(details.hotel_name ?? row.title),
    checkIn: String(details.check_in ?? formatDate(row.start)),
    checkOut: String(details.check_out ?? formatDate(row.end)),
    guestsLabel: `${String(details.guests ?? 1)} guest(s)`,
    roomLabel: String(details.room_name ?? row.subtitle),
    mealPlanLabel: "",
    cancellationLabel: status === "CONFIRMED" ? "Free cancellation until check-in" : "",
  };
}

export interface BookingsResult {
  bookings: BookingRecord[];
  pastSummaries: PastBookingSummary[];
  total: number;
}

export async function fetchBookings(
  tab?: BookingFilterTab
): Promise<BookingsResult> {
  const query = new URLSearchParams({ page: "1", limit: "50" });
  if (tab) query.set("tab", tab);
  const result = await api.get<BackendBooking[]>(
    `/api/v1/bookings?${query.toString()}`
  );
  const bookings = result.data.map(mapBooking);

  const pastSummaries: PastBookingSummary[] = bookings
    .filter((booking) => booking.tab === "completed")
    .map((booking) => ({
      id: booking.id,
      title: booking.category === "flight" ? booking.tripLabel : booking.hotelName ?? booking.reference,
      subtitle: booking.reference,
      amount: booking.totalPaid,
      statusLabel: "Completed",
    }));

  return { bookings, pastSummaries, total: result.meta?.total ?? bookings.length };
}

export async function cancelBooking(id: string): Promise<void> {
  await api.post<null>(`/api/v1/bookings/${id}/cancel`);
}
