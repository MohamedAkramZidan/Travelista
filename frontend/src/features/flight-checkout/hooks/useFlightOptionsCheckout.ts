import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import {
  ASSISTANCE_OPTIONS,
  calculateBookingOptionsTotal,
  calculateFareExtrasTotal,
  calculateSeatSelectionTotal,
  createInitialFlightDraft,
  FLEXIBILITY_OPTIONS,
  loadFlightCheckoutDraft,
  saveFlightCheckoutDraft,
} from "../services/flightCheckoutService";
import type {
  BookingOptionId,
  FlightCheckoutDraft,
} from "../types/flightCheckout.types";

export function useFlightOptionsCheckout() {
  const navigate = useNavigate();

  const [draft, setDraft] = useState<FlightCheckoutDraft>(() => {
    const loaded = loadFlightCheckoutDraft();
    if (loaded) {
      return {
        ...loaded,
        selectedOptionIds: loaded.selectedOptionIds ?? [],
      };
    }
    const fallback = createInitialFlightDraft();
    saveFlightCheckoutDraft(fallback);
    return fallback;
  });

  function handleToggleOption(optionId: BookingOptionId) {
    setDraft((prev) => {
      const exists = prev.selectedOptionIds.includes(optionId);
      const selectedOptionIds = exists
        ? prev.selectedOptionIds.filter((id) => id !== optionId)
        : [...prev.selectedOptionIds, optionId];
      const next = { ...prev, selectedOptionIds };
      saveFlightCheckoutDraft(next);
      return next;
    });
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
      draft.selectedOptionIds,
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

  function handleReviewBooking() {
    saveFlightCheckoutDraft(draft);
    navigate(ROUTES.FLIGHT_CHECKOUT_REVIEW);
  }

  return {
    draft,
    flexibilityOptions: FLEXIBILITY_OPTIONS,
    assistanceOptions: ASSISTANCE_OPTIONS,
    extrasTotal,
    handleToggleOption,
    handleReviewBooking,
  };
}
