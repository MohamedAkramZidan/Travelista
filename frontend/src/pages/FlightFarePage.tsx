import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import {
  BaggageSelector,
  FareBundleSelector,
  FLIGHT_CHECKOUT_STEPS,
  TripSummarySidebar,
  useFlightFareCheckout,
} from "../features/flight-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Flights", to: ROUTES.FLIGHTS },
  { label: "Search results", to: ROUTES.FLIGHTS },
  { label: "Complete your booking" },
];

export function FlightFarePage() {
  const {
    draft,
    bundles,
    baggageOptions,
    extrasTotal,
    handleSelectBundle,
    handleToggleBaggage,
    handleContinueToSeats,
  } = useFlightFareCheckout();

  return (
    <CheckoutLayout
      breadcrumbs={BREADCRUMBS}
      steps={FLIGHT_CHECKOUT_STEPS}
      currentStep={1}
      eyebrow="YOUR TRIP, YOUR WAY"
      title="Choose your fare & baggage"
      subtitle="Select the fare bundle and baggage allowance that suit your trip."
      sidebar={
        <TripSummarySidebar
          flight={draft.flight}
          travelersCount={draft.travelersCount}
          tripType={draft.tripType}
          cabinClass={draft.cabinClass}
          baseFareTotal={draft.baseFareTotal}
          taxesAndFees={draft.taxesAndFees}
          extrasTotal={extrasTotal}
          ctaLabel="Continue to seats"
          onContinue={handleContinueToSeats}
        />
      }
    >
      <FareBundleSelector
        bundles={bundles}
        selectedBundleId={draft.fareBundleId}
        travelersCount={draft.travelersCount}
        onSelectBundle={handleSelectBundle}
      />

      <BaggageSelector
        options={baggageOptions}
        selectedIds={draft.selectedBaggageIds}
        onToggleOption={handleToggleBaggage}
      />
    </CheckoutLayout>
  );
}
