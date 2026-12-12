import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import {
  FLIGHT_CHECKOUT_STEPS,
  SeatMapPanel,
  SeatTravelerSelector,
  SegmentCabinSelector,
  TripSummarySidebar,
  useFlightSeatCheckout,
} from "../features/flight-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Flights", to: ROUTES.FLIGHTS },
  { label: "Search results", to: ROUTES.FLIGHTS },
  { label: "Complete your booking" },
];

export function FlightSeatsPage() {
  const {
    draft,
    activeSegment,
    activeCabin,
    activeTravelerIndex,
    cabinConfig,
    cabinConfigs,
    seats,
    segmentSelections,
    travelerLabels,
    seatsTotal,
    setActiveSegment,
    setActiveCabin,
    setActiveTravelerIndex,
    handleToggleSeat,
    handleBackToFare,
    handleContinueToTravellers,
  } = useFlightSeatCheckout();

  return (
    <CheckoutLayout
      breadcrumbs={BREADCRUMBS}
      steps={FLIGHT_CHECKOUT_STEPS}
      currentStep={2}
      eyebrow="YOUR TRIP, YOUR WAY"
      title="Choose your seats"
      subtitle="Seat maps, cabin layouts and availability are shown separately for each flight segment."
      sidebar={
        <TripSummarySidebar
          flight={draft.flight}
          travelersCount={draft.travelersCount}
          tripType={draft.tripType}
          cabinClass={activeCabin}
          baseFareTotal={draft.baseFareTotal}
          taxesAndFees={draft.taxesAndFees}
          extrasTotal={seatsTotal}
          extrasLabel="Seat selection"
          displaySegment={activeSegment}
          ctaLabel="Continue to travellers"
          onContinue={handleContinueToTravellers}
        />
      }
    >
      <SegmentCabinSelector
        flight={draft.flight}
        tripType={draft.tripType}
        activeSegment={activeSegment}
        activeCabin={activeCabin}
        aircraftName={cabinConfig.aircraft}
        cabinConfigs={cabinConfigs}
        onSelectSegment={setActiveSegment}
        onSelectCabin={setActiveCabin}
      />

      <SeatMapPanel
        cabinConfig={cabinConfig}
        activeSegment={activeSegment}
        seats={seats}
        segmentSelections={segmentSelections}
        onToggleSeat={handleToggleSeat}
      />

      <SeatTravelerSelector
        travelerLabels={travelerLabels}
        activeTravelerIndex={activeTravelerIndex}
        segmentSelections={segmentSelections}
        onSelectTraveler={setActiveTravelerIndex}
        onBack={handleBackToFare}
        onContinue={handleContinueToTravellers}
      />
    </CheckoutLayout>
  );
}
