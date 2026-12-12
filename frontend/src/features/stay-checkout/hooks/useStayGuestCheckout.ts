import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import type { StaySearchQuery } from "../../../types/travel";
import type { HotelListing } from "../../hotels";
import {
  createInitialStayDraft,
  loadStayCheckoutDraft,
  saveStayCheckoutDraft,
} from "../services/stayCheckoutService";
import type {
  LeadGuestDetails,
  LeadGuestFieldErrors,
  StayCheckoutDraft,
} from "../types/stayCheckout.types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface StayRouteState {
  hotel?: HotelListing;
  searchState?: StaySearchQuery;
}

function validateLeadGuest(g: LeadGuestDetails): LeadGuestFieldErrors {
  const errors: LeadGuestFieldErrors = {};
  if (!g.firstName.trim()) errors.firstName = "First name is required.";
  if (!g.lastName.trim()) errors.lastName = "Last name is required.";
  if (!g.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_PATTERN.test(g.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }
  if (!g.phone.trim()) errors.phone = "Phone number is required.";
  if (!g.nationality) errors.nationality = "Nationality is required.";
  return errors;
}

export function useStayGuestCheckout() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as StayRouteState | null) ?? null;

  const [draft, setDraft] = useState<StayCheckoutDraft>(() => {
    if (routeState?.hotel) {
      const initial = createInitialStayDraft(
        routeState.hotel,
        routeState.searchState
      );
      saveStayCheckoutDraft(initial);
      return initial;
    }

    const loaded = loadStayCheckoutDraft();
    if (loaded) return loaded;

    const fallback = createInitialStayDraft();
    saveStayCheckoutDraft(fallback);
    return fallback;
  });

  const [errors, setErrors] = useState<LeadGuestFieldErrors>({});

  function handleChangeLeadGuest<K extends keyof LeadGuestDetails>(
    field: K,
    value: LeadGuestDetails[K]
  ) {
    setDraft((prev) => {
      const next = {
        ...prev,
        leadGuest: { ...prev.leadGuest, [field]: value },
      };
      saveStayCheckoutDraft(next);
      return next;
    });

    setErrors((prev) => {
      if (!prev[field]) return prev;
      return { ...prev, [field]: undefined };
    });
  }

  function handleUpdateAdditionalGuest(index: number, fullName: string) {
    setDraft((prev) => {
      const next = {
        ...prev,
        additionalGuests: prev.additionalGuests.map((g) =>
          g.index === index ? { ...g, fullName } : g
        ),
      };
      saveStayCheckoutDraft(next);
      return next;
    });
  }

  function handleChangeArrivalTime(arrivalTime: string) {
    setDraft((prev) => {
      const next = { ...prev, arrivalTime };
      saveStayCheckoutDraft(next);
      return next;
    });
  }

  function handleContinueToOptions() {
    const validationErrors = validateLeadGuest(draft.leadGuest);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    saveStayCheckoutDraft(draft);
    navigate(ROUTES.STAY_CHECKOUT_OPTIONS);
  }

  return {
    draft,
    errors,
    handleChangeLeadGuest,
    handleUpdateAdditionalGuest,
    handleChangeArrivalTime,
    handleContinueToOptions,
  };
}
