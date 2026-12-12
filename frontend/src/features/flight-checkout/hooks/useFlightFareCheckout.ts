import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import type { FlightOffer, FlightSearchFormState } from "../../flights";
import {
  BAGGAGE_OPTIONS,
  calculateFareExtrasTotal,
  createInitialFlightDraft,
  FARE_BUNDLES,
  loadFlightCheckoutDraft,
  saveFlightCheckoutDraft,
} from "../services/flightCheckoutService";
import type {
  BaggageOptionId,
  FareBundleId,
  FlightCheckoutDraft,
} from "../types/flightCheckout.types";

interface FlightRouteState {
  flight?: FlightOffer;
  searchState?: FlightSearchFormState;
}

export function useFlightFareCheckout() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as FlightRouteState | null) ?? null;

  const [draft, setDraft] = useState<FlightCheckoutDraft>(() => {
    if (routeState?.flight) {
      const travelersCount = routeState.searchState
        ? routeState.searchState.travelers.adults +
          routeState.searchState.travelers.children +
          routeState.searchState.travelers.infants
        : 2;
      const initial = createInitialFlightDraft(
        routeState.flight,
        travelersCount
      );
      if (routeState.searchState) {
        initial.tripType = routeState.searchState.tripType;
        initial.cabinClass = routeState.searchState.cabinClass;
      }
      saveFlightCheckoutDraft(initial);
      return initial;
    }

    return loadFlightCheckoutDraft() ?? createInitialFlightDraft();
  });

  function handleSelectBundle(fareBundleId: FareBundleId) {
    setDraft((prev) => {
      const next = { ...prev, fareBundleId };
      saveFlightCheckoutDraft(next);
      return next;
    });
  }

  function handleToggleBaggage(optionId: BaggageOptionId) {
    if (optionId === "personal") return;

    setDraft((prev) => {
      const exists = prev.selectedBaggageIds.includes(optionId);
      const selectedBaggageIds = exists
        ? prev.selectedBaggageIds.filter((id) => id !== optionId)
        : [...prev.selectedBaggageIds, optionId];
      const next = { ...prev, selectedBaggageIds };
      saveFlightCheckoutDraft(next);
      return next;
    });
  }

  const extrasTotal = useMemo(
    () =>
      calculateFareExtrasTotal(
        draft.fareBundleId,
        draft.selectedBaggageIds,
        draft.travelersCount
      ),
    [draft.fareBundleId, draft.selectedBaggageIds, draft.travelersCount]
  );

  function handleContinueToSeats() {
    saveFlightCheckoutDraft(draft);
    navigate(ROUTES.FLIGHT_CHECKOUT_SEATS);
  }

  return {
    draft,
    bundles: FARE_BUNDLES,
    baggageOptions: BAGGAGE_OPTIONS,
    extrasTotal,
    handleSelectBundle,
    handleToggleBaggage,
    handleContinueToSeats,
  };
}
