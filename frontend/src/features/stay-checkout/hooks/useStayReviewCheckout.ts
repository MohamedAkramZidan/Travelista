import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  BookingResultState,
  PaymentCardDetails,
  PaymentMethodType,
} from "../../../components/ui";
import { submitStayBooking } from "../../../lib/checkout";
import { ROUTES } from "../../../router/routes";
import {
  calculateStayExtrasTotal,
  createInitialStayDraft,
  loadStayCheckoutDraft,
  saveStayCheckoutDraft,
} from "../services/stayCheckoutService";
import type { StayCheckoutDraft } from "../types/stayCheckout.types";

const INITIAL_CARD_DETAILS: PaymentCardDetails = {
  cardholderName: "",
  cardNumber: "",
  expiryDate: "",
  securityCode: "",
};

export function useStayReviewCheckout() {
  const navigate = useNavigate();

  const [draft] = useState<StayCheckoutDraft>(() => {
    const loaded = loadStayCheckoutDraft();
    if (loaded) return loaded;
    const fallback = createInitialStayDraft();
    saveStayCheckoutDraft(fallback);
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

  const extrasTotal = useMemo(
    () => calculateStayExtrasTotal(draft.selectedExtraIds ?? []),
    [draft.selectedExtraIds]
  );

  async function handleConfirmAndPay() {
    setIsProcessing(true);
    setSubmitError(null);
    try {
      const submission = await submitStayBooking({
        hotelId: draft.hotel.hotel_id,
        roomName: draft.roomName,
        checkIn: draft.checkIn,
        checkOut: draft.checkOut,
        guests: draft.adults + draft.children,
        rooms: draft.rooms,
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

  function handleEditGuests() {
    navigate(ROUTES.STAY_CHECKOUT_GUEST);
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
    setPaymentMethod,
    handleChangeCardField,
    handleConfirmAndPay,
    handlePreviewError,
    handleCloseResult,
    handleEditGuests,
    handleViewBookings,
    handleBackToTravel,
  };
}
