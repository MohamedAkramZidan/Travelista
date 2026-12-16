import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  BookingResultState,
  PaymentCardDetails,
  PaymentMethodType,
} from "../../../components/ui";
import { submitFlightBooking } from "../../../lib/checkout";
import { ROUTES } from "../../../router/routes";
import {
  calculateBookingOptionsTotal,
  calculateFareExtrasTotal,
  calculateSeatSelectionTotal,
  createInitialFlightDraft,
  FARE_BUNDLES,
  loadFlightCheckoutDraft,
  saveFlightCheckoutDraft,
} from "../services/flightCheckoutService";
import type { FlightCheckoutDraft } from "../types/flightCheckout.types";

const INITIAL_CARD_DETAILS: PaymentCardDetails = {
  cardholderName: "",
  cardNumber: "",
  expiryDate: "",
  securityCode: "",
};

export function useFlightReviewCheckout() {
  const navigate = useNavigate();

  const [draft] = useState<FlightCheckoutDraft>(() => {
    const loaded = loadFlightCheckoutDraft();
    if (loaded) return loaded;
    const fallback = createInitialFlightDraft();
    saveFlightCheckoutDraft(fallback);
    return fallback;
  });

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodType>("card");
  const [cardDetails, setCardDetails] =
    useState<PaymentCardDetails>(INITIAL_CARD_DETAILS);
  const [bookingResult, setBookingResult] =
    useState<BookingResultState | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function handleChangeCardField<K extends keyof PaymentCardDetails>(
    field: K,
    value: PaymentCardDetails[K]
  ) {
    setCardDetails((prev) => ({ ...prev, [field]: value }));
  }

  const extrasTotal = useMemo(() => {
    const fareExtras = calculateFareExtrasTotal(
      draft.fareBundleId,
      draft.selectedBaggageIds,
      draft.travelersCount
    );
    const seatExtras = calculateSeatSelectionTotal(
      draft.seatSelections ?? { outbound: [], return: [] }
    );
    const optionsExtras = calculateBookingOptionsTotal(
      draft.selectedOptionIds ?? [],
      draft.travelersCount
    );
    return fareExtras + seatExtras + optionsExtras;
  }, [
    draft.fareBundleId,
    draft.selectedBaggageIds,
    draft.travelersCount,
    draft.seatSelections,
    draft.selectedOptionIds,
  ]);

  const fareLabel = useMemo(() => {
    const bundle = FARE_BUNDLES.find((b) => b.id === draft.fareBundleId);
    return bundle ? bundle.name : "Basic";
  }, [draft.fareBundleId]);

  const baggageLabel = useMemo(() => {
    const parts: string[] = [];
    if (draft.selectedBaggageIds.includes("checked")) parts.push("1 × 23 kg");
    if (draft.selectedBaggageIds.includes("cabin")) parts.push("cabin bag");
    if (parts.length === 0) return "Personal item included";
    return parts.join(" + ");
  }, [draft.selectedBaggageIds]);

  const seatsLabel = useMemo(() => {
    const outboundSeats = draft.seatSelections?.outbound ?? [];
    const returnSeats = draft.seatSelections?.return ?? [];
    const allSeats = [...outboundSeats, ...returnSeats];
    if (allSeats.length === 0) return "Auto-assigned";
    return allSeats.map((s) => s.seat_number).join(", ");
  }, [draft.seatSelections]);

  async function handlePaySecurely() {
    setIsProcessing(true);
    setSubmitError(null);
    try {
      const traveler = draft.travelers[0];
      const seat = draft.seatSelections?.outbound?.[0];
      const submission = await submitFlightBooking({
        flightId: draft.flight.flight_id,
        seatId: seat?.flight_seat_id,
        seatNumber: seat?.seat_number,
        passenger: {
          fullName: `${traveler?.firstName ?? ""} ${traveler?.lastName ?? ""}`.trim() || "Traveler",
          dateOfBirth: traveler?.dateOfBirth || "1990-01-01",
          nationality: traveler?.nationality,
          documentType: traveler?.documentType,
          documentNumber: traveler?.documentNumber,
        },
      });
      setBookingResult({ status: "success", referenceCode: submission.reference });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "The booking could not be completed."
      );
      setBookingResult({ status: "error" });
    } finally {
      setIsProcessing(false);
    }
  }

  function handlePreviewError() {
    setBookingResult({ status: "error" });
  }

  const handleCloseResult = useCallback(() => {
    setBookingResult(null);
  }, []);

  function handleEditTravellers() {
    navigate(ROUTES.FLIGHT_CHECKOUT_TRAVELLERS);
  }

  function handleViewBookings() {
    setBookingResult(null);
    navigate(ROUTES.BOOKINGS);
  }

  function handleBackToTravel() {
    setBookingResult(null);
    navigate(ROUTES.HOME);
  }

  return {
    draft,
    paymentMethod,
    cardDetails,
    bookingResult,
    isProcessing,
    submitError,
    extrasTotal,
    fareLabel,
    baggageLabel,
    seatsLabel,
    setPaymentMethod,
    handleChangeCardField,
    handlePaySecurely,
    handlePreviewError,
    handleCloseResult,
    handleEditTravellers,
    handleViewBookings,
    handleBackToTravel,
  };
}
