import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  BookingResultState,
  PaymentCardDetails,
  PaymentMethodType,
} from "../../../components/ui";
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

  function handlePaySecurely() {
    setBookingResult({ status: "success", referenceCode: "TRV-8K2M9P" });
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
