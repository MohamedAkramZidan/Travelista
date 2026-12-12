import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import {
  calculateFareExtrasTotal,
  calculateSeatSelectionTotal,
  createDefaultTravelers,
  createInitialFlightDraft,
  loadFlightCheckoutDraft,
  saveFlightCheckoutDraft,
} from "../services/flightCheckoutService";
import type {
  ContactDetails,
  ContactFieldErrors,
  FlightCheckoutDraft,
  TravelerDetails,
  TravelerFieldErrors,
} from "../types/flightCheckout.types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateTraveler(t: TravelerDetails): TravelerFieldErrors {
  const errors: TravelerFieldErrors = {};
  if (!t.firstName.trim()) errors.firstName = "First name is required.";
  if (!t.lastName.trim()) errors.lastName = "Last name is required.";
  if (!t.dateOfBirth) errors.dateOfBirth = "Date of birth is required.";
  if (!t.gender) errors.gender = "Gender is required.";
  if (!t.nationality) errors.nationality = "Nationality is required.";
  if (!t.documentNumber.trim()) {
    errors.documentNumber = "Document number is required.";
  }
  if (!t.expiryDate) errors.expiryDate = "Expiry date is required.";
  return errors;
}

function validateContact(c: ContactDetails): ContactFieldErrors {
  const errors: ContactFieldErrors = {};
  if (!c.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_PATTERN.test(c.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }
  if (!c.phone.trim()) {
    errors.phone = "Phone number is required.";
  }
  return errors;
}

export function useFlightTravellersCheckout() {
  const navigate = useNavigate();

  const [draft, setDraft] = useState<FlightCheckoutDraft>(() => {
    const loaded = loadFlightCheckoutDraft();
    if (loaded) {
      const hasAnyFilled = loaded.travelers?.some((t) => t.firstName.trim());
      return {
        ...loaded,
        travelers:
          loaded.travelers &&
          loaded.travelers.length === loaded.travelersCount &&
          hasAnyFilled
            ? loaded.travelers
            : createDefaultTravelers(loaded.travelersCount),
        contactDetails:
          loaded.contactDetails?.email
            ? loaded.contactDetails
            : {
                email: "sarah.mansour@example.com",
                phone: "+20 100 234 5678",
              },
      };
    }
    const fallback = createInitialFlightDraft();
    saveFlightCheckoutDraft(fallback);
    return fallback;
  });

  const [activeTravelerIndex, setActiveTravelerIndex] = useState(0);
  const [travelerErrors, setTravelerErrors] = useState<TravelerFieldErrors>({});
  const [contactErrors, setContactErrors] = useState<ContactFieldErrors>({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

  const activeTraveler =
    draft.travelers[activeTravelerIndex] ?? draft.travelers[0];

  function handleChangeTravelerField<K extends keyof TravelerDetails>(
    field: K,
    value: TravelerDetails[K]
  ) {
    setDraft((prev) => {
      const nextTravelers = prev.travelers.map((t) =>
        t.index === activeTravelerIndex ? { ...t, [field]: value } : t
      );
      const next = { ...prev, travelers: nextTravelers };
      saveFlightCheckoutDraft(next);
      return next;
    });

    setTravelerErrors((prev) => {
      if (!prev[field]) return prev;
      return { ...prev, [field]: undefined };
    });
  }

  function handleChangeContactField<K extends keyof ContactDetails>(
    field: K,
    value: ContactDetails[K]
  ) {
    setDraft((prev) => {
      const next = {
        ...prev,
        contactDetails: { ...prev.contactDetails, [field]: value },
      };
      saveFlightCheckoutDraft(next);
      return next;
    });

    setContactErrors((prev) => {
      if (!prev[field]) return prev;
      return { ...prev, [field]: undefined };
    });
  }

  function handleSelectTraveler(index: number) {
    setActiveTravelerIndex(index);
    setTravelerErrors({});
    window.scrollTo({ top: 180, behavior: "smooth" });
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
    return fareExtras + seatExtras;
  }, [
    draft.fareBundleId,
    draft.selectedBaggageIds,
    draft.travelersCount,
    draft.seatSelections,
  ]);

  function handleContinueToExtras() {
    setHasAttemptedSubmit(true);

    const contactErrs = validateContact(draft.contactDetails);
    const firstInvalidIndex = draft.travelers.findIndex(
      (traveler) => Object.keys(validateTraveler(traveler)).length > 0
    );

    if (firstInvalidIndex !== -1 || Object.keys(contactErrs).length > 0) {
      if (firstInvalidIndex !== -1) {
        const targetTraveler = draft.travelers[firstInvalidIndex];
        setActiveTravelerIndex(firstInvalidIndex);
        setTravelerErrors(validateTraveler(targetTraveler));
      } else {
        setTravelerErrors({});
      }
      setContactErrors(contactErrs);
      window.scrollTo({ top: 180, behavior: "smooth" });
      return;
    }

    saveFlightCheckoutDraft(draft);
    navigate(ROUTES.FLIGHT_CHECKOUT_OPTIONS);
  }

  return {
    draft,
    activeTraveler,
    activeTravelerIndex,
    travelerErrors,
    contactErrors,
    hasAttemptedSubmit,
    extrasTotal,
    handleChangeTravelerField,
    handleChangeContactField,
    handleSelectTraveler,
    handleContinueToExtras,
  };
}
