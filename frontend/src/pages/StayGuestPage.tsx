import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import {
  LeadGuestFormPanel,
  STAY_CHECKOUT_STEPS,
  StayingGuestsPanel,
  StaySummarySidebar,
  useStayGuestCheckout,
} from "../features/stay-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Stays", to: ROUTES.HOTELS },
  { label: "Hotel details", to: ROUTES.HOTELS },
  { label: "Complete your reservation" },
];

export function StayGuestPage() {
  const {
    draft,
    errors,
    handleChangeLeadGuest,
    handleUpdateAdditionalGuest,
    handleChangeArrivalTime,
    handleContinueToOptions,
  } = useStayGuestCheckout();

  const leadGuestName = [draft.leadGuest.firstName, draft.leadGuest.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <CheckoutLayout
      breadcrumbs={BREADCRUMBS}
      steps={STAY_CHECKOUT_STEPS}
      currentStep={2}
      eyebrow="YOUR TRIP, YOUR WAY"
      title="Add guest details"
      subtitle="Tell us who will be staying at the property."
      sidebar={
        <StaySummarySidebar
          draft={draft}
          ctaLabel="Continue to stay options"
          onContinue={handleContinueToOptions}
        />
      }
    >
      <LeadGuestFormPanel
        leadGuest={draft.leadGuest}
        errors={errors}
        onChange={handleChangeLeadGuest}
      />

      <StayingGuestsPanel
        leadGuestName={leadGuestName}
        adultsCount={draft.adults}
        additionalGuests={draft.additionalGuests}
        arrivalTime={draft.arrivalTime}
        onUpdateAdditionalGuest={handleUpdateAdditionalGuest}
        onChangeArrivalTime={handleChangeArrivalTime}
      />
    </CheckoutLayout>
  );
}
