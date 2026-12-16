import { api, newIdempotencyKey } from "./http";

interface OrderItem {
  type: "flight" | "hotel";
  flight_booking_id?: string;
  room_booking_id?: string;
}

interface OrderResponse {
  order_id: string;
  status: string;
  total_amount: number;
  items: OrderItem[];
}

interface PaymentResponse {
  payment_id: string;
  status: string;
}

interface SeatRow {
  flight_seat_id: string;
  seat_number: string;
  status: "available" | "occupied";
}

interface RoomRow {
  room_id: string;
  name: string;
  available: number;
}

async function payOrder(orderId: string): Promise<void> {
  const payment = await api.post<PaymentResponse>(
    `/api/v1/orders/${orderId}/payments`,
    {},
    { idempotencyKey: newIdempotencyKey() }
  );
  await api.post<PaymentResponse>(
    `/api/v1/payments/${payment.data.payment_id}/confirm`,
    { outcome: "paid" }
  );
}

function referenceFor(order: OrderResponse, prefix: string): string {
  const booking = order.items[0];
  const raw =
    booking?.flight_booking_id ?? booking?.room_booking_id ?? order.order_id;
  return `${prefix}-${raw.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export interface BookingSubmission {
  reference: string;
  orderId: string;
}

export interface FlightBookingInput {
  flightId: string;
  seatId?: string;
  seatNumber?: string;
  passenger: {
    fullName: string;
    dateOfBirth: string;
    nationality?: string;
    documentType?: string;
    documentNumber?: string;
  };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The seat picker renders decorative seats ("A1"); the database stores "1A".
function normalizeSeatNumber(value: string): string {
  const match = /^([A-Za-z]+)(\d+)$/.exec(value.trim());
  if (match) return `${match[2]}${match[1].toUpperCase()}`;
  return value.trim().toUpperCase();
}

export async function submitFlightBooking(
  input: FlightBookingInput
): Promise<BookingSubmission> {
  let seatId =
    input.seatId && UUID_PATTERN.test(input.seatId) ? input.seatId : undefined;
  if (!seatId) {
    // Seat ids produced by the seat map are presentation-only. Resolve a real
    // seat from the API, preferring the seat number the traveller picked.
    const seats = await api.get<SeatRow[]>(`/api/v1/flights/${input.flightId}/seats`, {
      auth: false,
    });
    const wanted = input.seatNumber
      ? normalizeSeatNumber(input.seatNumber)
      : "";
    const free =
      seats.data.find(
        (seat) =>
          seat.status === "available" &&
          wanted !== "" &&
          normalizeSeatNumber(seat.seat_number) === wanted
      ) ?? seats.data.find((seat) => seat.status === "available");
    if (!free) {
      throw new Error("No seats are left on this flight.");
    }
    seatId = free.flight_seat_id;
  }

  const order = await api.post<OrderResponse>(
    "/api/v1/orders",
    {
      currency: "USD",
      items: [
        {
          type: "flight",
          flight_seat_id: seatId,
          passenger: {
            full_name: input.passenger.fullName,
            date_of_birth: input.passenger.dateOfBirth,
            nationality: input.passenger.nationality,
            document_type: input.passenger.documentType,
            document_number: input.passenger.documentNumber,
          },
        },
      ],
    },
    { idempotencyKey: newIdempotencyKey() }
  );

  await payOrder(order.data.order_id);
  return { reference: referenceFor(order.data, "TRV"), orderId: order.data.order_id };
}

export interface StayBookingInput {
  hotelId: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
}

export async function submitStayBooking(
  input: StayBookingInput
): Promise<BookingSubmission> {
  const query = new URLSearchParams({
    check_in: input.checkIn,
    check_out: input.checkOut,
    guests: String(input.guests),
  });
  const rooms = await api.get<RoomRow[]>(
    `/api/v1/hotels/${input.hotelId}/rooms?${query.toString()}`,
    { auth: false }
  );
  const room =
    rooms.data.find((item) => item.name === input.roomName && item.available > 0) ??
    rooms.data.find((item) => item.available > 0);
  if (!room) {
    throw new Error("No rooms are available for the selected dates.");
  }

  const order = await api.post<OrderResponse>(
    "/api/v1/orders",
    {
      currency: "USD",
      items: [
        {
          type: "hotel",
          room_id: room.room_id,
          check_in: input.checkIn,
          check_out: input.checkOut,
          guests: input.guests,
          rooms: input.rooms,
        },
      ],
    },
    { idempotencyKey: newIdempotencyKey() }
  );

  await payOrder(order.data.order_id);
  return { reference: referenceFor(order.data, "HTL"), orderId: order.data.order_id };
}
