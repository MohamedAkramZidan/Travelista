import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import { BookingResultModal, PaymentMethodPanel } from "../components/ui";
import {
  FLIGHT_CHECKOUT_STEPS,
  FlightReviewPanel,
  TravellerSummaryPanel,
  TripSummarySidebar,
  useFlightReviewCheckout,
} from "../features/flight-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Flights", to: ROUTES.FLIGHTS },
  { label: "Search results", to: ROUTES.FLIGHTS },
  { label: "Complete your booking" },
];

export function FlightReviewPage() {
  const {
    draft,
    paymentMethod,
    cardDetails,
    bookingResult,
    extrasTotal,
    fareLabel,
    baggageLabel,
    seatsLabel,
    setPaymentMethod,
    handleChangeCardField,
    handlePaySecurely,
    handlePreviewError,
    handleCloseResult,
    handleEditTravellers,
    handleViewBookings,
    handleBackToTravel,
  } = useFlightReviewCheckout();

  return (
    <>
      <CheckoutLayout
        breadcrumbs={BREADCRUMBS}
        steps={FLIGHT_CHECKOUT_STEPS}
        currentStep={5}
        eyebrow="YOUR TRIP, YOUR WAY"
        title="Review & pay"
        subtitle="One final check before you confirm your flight booking."
        sidebar={
          <TripSummarySidebar
            flight={draft.flight}
            travelersCount={draft.travelersCount}
            tripType={draft.tripType}
            cabinClass={draft.cabinClass}
            baseFareTotal={draft.baseFareTotal}
            taxesAndFees={draft.taxesAndFees}
            extrasTotal={extrasTotal}
            ctaLabel="Pay securely"
            disclaimerText="Demo only · No payment is processed"
            onContinue={handlePaySecurely}
            onPreviewError={handlePreviewError}
          />
        }
      >
        <FlightReviewPanel
          flight={draft.flight}
          fareLabel={fareLabel}
          baggageLabel={baggageLabel}
          seatsLabel={seatsLabel}
        />

        <TravellerSummaryPanel
          travelers={draft.travelers}
          contactEmail={draft.contactDetails.email}
          onEditTravellers={handleEditTravellers}
        />

        <PaymentMethodPanel
          method={paymentMethod}
          cardDetails={cardDetails}
          disclaimerText="By selecting “Pay securely”, you confirm that the traveller details and fare conditions are correct. This preview does not process payments or store card information."
          onChangeMethod={setPaymentMethod}
          onChangeCardField={handleChangeCardField}
        />
      </CheckoutLayout>

      <BookingResultModal
        result={bookingResult}
        onClose={handleCloseResult}
        onViewBookings={handleViewBookings}
        onBackToTravel={handleBackToTravel}
        onRetry={handlePaySecurely}
      />
    </>
  );
}
