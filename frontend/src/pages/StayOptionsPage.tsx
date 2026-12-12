import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import {
  RoomPolicyPanel,
  SpecialRequestsPanel,
  STAY_CHECKOUT_STEPS,
  StayExtrasPanel,
  StaySummarySidebar,
  useStayOptionsCheckout,
} from "../features/stay-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Stays", to: ROUTES.HOTELS },
  { label: "Hotel details", to: ROUTES.HOTELS },
  { label: "Complete your reservation" },
];

export function StayOptionsPage() {
  const {
    draft,
    extraOptions,
    extrasTotal,
    handleToggleExtra,
    handleChangeSpecialRequests,
    handleReviewStay,
  } = useStayOptionsCheckout();

  return (
    <CheckoutLayout
      breadcrumbs={BREADCRUMBS}
      steps={STAY_CHECKOUT_STEPS}
      currentStep={3}
      eyebrow="YOUR TRIP, YOUR WAY"
      title="Review your room & extras"
      subtitle="Confirm the room conditions and add optional services."
      sidebar={
        <StaySummarySidebar
          draft={draft}
          extrasTotal={extrasTotal}
          ctaLabel="Review your stay"
          onContinue={handleReviewStay}
        />
      }
    >
      <RoomPolicyPanel
        roomName={draft.roomName}
        adultsCount={draft.adults}
        checkIn={draft.checkIn}
        checkOut={draft.checkOut}
      />

      <StayExtrasPanel
        options={extraOptions}
        selectedIds={draft.selectedExtraIds}
        onToggle={handleToggleExtra}
      />

      <SpecialRequestsPanel
        value={draft.specialRequests}
        onChange={handleChangeSpecialRequests}
      />
    </CheckoutLayout>
  );
}
