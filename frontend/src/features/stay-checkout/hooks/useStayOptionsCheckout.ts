import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import {
  calculateStayExtrasTotal,
  createInitialStayDraft,
  loadStayCheckoutDraft,
  saveStayCheckoutDraft,
  STAY_EXTRA_OPTIONS,
} from "../services/stayCheckoutService";
import type {
  StayCheckoutDraft,
  StayExtraOptionId,
} from "../types/stayCheckout.types";

export function useStayOptionsCheckout() {
  const navigate = useNavigate();

  const [draft, setDraft] = useState<StayCheckoutDraft>(() => {
    const loaded = loadStayCheckoutDraft();
    if (loaded) {
      return {
        ...loaded,
        selectedExtraIds: loaded.selectedExtraIds ?? [],
        specialRequests: loaded.specialRequests ?? "",
      };
    }
    const fallback = createInitialStayDraft();
    saveStayCheckoutDraft(fallback);
    return fallback;
  });

  function handleToggleExtra(extraId: StayExtraOptionId) {
    setDraft((prev) => {
      const exists = prev.selectedExtraIds.includes(extraId);
      const selectedExtraIds = exists
        ? prev.selectedExtraIds.filter((id) => id !== extraId)
        : [...prev.selectedExtraIds, extraId];
      const next = { ...prev, selectedExtraIds };
      saveStayCheckoutDraft(next);
      return next;
    });
  }

  function handleChangeSpecialRequests(specialRequests: string) {
    setDraft((prev) => {
      const next = { ...prev, specialRequests };
      saveStayCheckoutDraft(next);
      return next;
    });
  }

  const extrasTotal = useMemo(
    () => calculateStayExtrasTotal(draft.selectedExtraIds),
    [draft.selectedExtraIds]
  );

  function handleReviewStay() {
    saveStayCheckoutDraft(draft);
    navigate(ROUTES.STAY_CHECKOUT_REVIEW);
  }

  return {
    draft,
    extraOptions: STAY_EXTRA_OPTIONS,
    extrasTotal,
    handleToggleExtra,
    handleChangeSpecialRequests,
    handleReviewStay,
  };
}
