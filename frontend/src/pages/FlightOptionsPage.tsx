import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import {
  BookingOptionsPanel,
  FLIGHT_CHECKOUT_STEPS,
  TripSummarySidebar,
  useFlightOptionsCheckout,
} from "../features/flight-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Flights", to: ROUTES.FLIGHTS },
  { label: "Search results", to: ROUTES.FLIGHTS },
  { label: "Complete your booking" },
];

export function FlightOptionsPage() {
  const {
    draft,
    flexibilityOptions,
    assistanceOptions,
    extrasTotal,
    handleToggleOption,
    handleReviewBooking,
  } = useFlightOptionsCheckout();

  return (
    <CheckoutLayout
      breadcrumbs={BREADCRUMBS}
      steps={FLIGHT_CHECKOUT_STEPS}
      currentStep={4}
      eyebrow="YOUR TRIP, YOUR WAY"
      title="Add booking options"
      subtitle="Choose any additional services you want for this journey."
      sidebar={
        <TripSummarySidebar
          flight={draft.flight}
          travelersCount={draft.travelersCount}
          tripType={draft.tripType}
          cabinClass={draft.cabinClass}
          baseFareTotal={draft.baseFareTotal}
          taxesAndFees={draft.taxesAndFees}
          extrasTotal={extrasTotal}
          ctaLabel="Review booking"
          onContinue={handleReviewBooking}
        />
      }
    >
      <BookingOptionsPanel
        title="Make your trip more flexible"
        subtitle="Optional services. Review the terms and price before adding."
        options={flexibilityOptions}
        selectedIds={draft.selectedOptionIds}
        onToggle={handleToggleOption}
      />

      <BookingOptionsPanel
        title="Special assistance"
        subtitle="Let the airline know if you need assistance during your journey."
        options={assistanceOptions}
        selectedIds={draft.selectedOptionIds}
        onToggle={handleToggleOption}
      />
    </CheckoutLayout>
  );
}
