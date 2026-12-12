import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import {
  AdditionalTravellersPanel,
  ContactDetailsPanel,
  FLIGHT_CHECKOUT_STEPS,
  TravellerFormPanel,
  TripSummarySidebar,
  useFlightTravellersCheckout,
} from "../features/flight-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Flights", to: ROUTES.FLIGHTS },
  { label: "Search results", to: ROUTES.FLIGHTS },
  { label: "Complete your booking" },
];

export function FlightTravellersPage() {
  const {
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
  } = useFlightTravellersCheckout();

  return (
    <CheckoutLayout
      breadcrumbs={BREADCRUMBS}
      steps={FLIGHT_CHECKOUT_STEPS}
      currentStep={3}
      eyebrow="YOUR TRIP, YOUR WAY"
      title="Add traveller details"
      subtitle="Use the exact names and document information required by the airline."
      sidebar={
        <TripSummarySidebar
          flight={draft.flight}
          travelersCount={draft.travelersCount}
          tripType={draft.tripType}
          cabinClass={draft.cabinClass}
          baseFareTotal={draft.baseFareTotal}
          taxesAndFees={draft.taxesAndFees}
          extrasTotal={extrasTotal}
          ctaLabel="Continue to extras"
          onContinue={handleContinueToExtras}
        />
      }
    >
      <TravellerFormPanel
        traveler={activeTraveler}
        travelers={draft.travelers}
        activeIndex={activeTravelerIndex}
        isPrimary={activeTravelerIndex === 0}
        errors={travelerErrors}
        onSelectTraveler={handleSelectTraveler}
        onChange={handleChangeTravelerField}
      />

      <ContactDetailsPanel
        contact={draft.contactDetails}
        errors={contactErrors}
        onChange={handleChangeContactField}
      />

      <AdditionalTravellersPanel
        travelers={draft.travelers}
        activeIndex={activeTravelerIndex}
        showMissingAlert={hasAttemptedSubmit}
        onSelectTraveler={handleSelectTraveler}
      />
    </CheckoutLayout>
  );
}
