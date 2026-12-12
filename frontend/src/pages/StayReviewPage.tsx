import { CheckoutLayout, type BreadcrumbItem } from "../components/layout";
import { BookingResultModal, PaymentMethodPanel } from "../components/ui";
import {
  GuestSummaryPanel,
  STAY_CHECKOUT_STEPS,
  StayReviewPanel,
  StaySummarySidebar,
  useStayReviewCheckout,
} from "../features/stay-checkout";
import { ROUTES } from "../router/routes";

const BREADCRUMBS: readonly BreadcrumbItem[] = [
  { label: "Stays", to: ROUTES.HOTELS },
  { label: "Hotel details", to: ROUTES.HOTELS },
  { label: "Complete your reservation" },
];

export function StayReviewPage() {
  const {
    draft,
    paymentMethod,
    cardDetails,
    bookingResult,
    extrasTotal,
    setPaymentMethod,
    handleChangeCardField,
    handleConfirmAndPay,
    handlePreviewError,
    handleCloseResult,
    handleEditGuests,
    handleViewBookings,
    handleBackToTravel,
  } = useStayReviewCheckout();

  return (
    <>
      <CheckoutLayout
        breadcrumbs={BREADCRUMBS}
        steps={STAY_CHECKOUT_STEPS}
        currentStep={4}
        eyebrow="YOUR TRIP, YOUR WAY"
        title="Review & pay for your stay"
        subtitle="Check the reservation details, cancellation policy and payment."
        sidebar={
          <StaySummarySidebar
            draft={draft}
            extrasTotal={extrasTotal}
            ctaLabel="Confirm & pay"
            disclaimerText="Demo only · No payment is processed"
            onContinue={handleConfirmAndPay}
            onPreviewError={handlePreviewError}
          />
        }
      >
        <StayReviewPanel draft={draft} />

        <GuestSummaryPanel
          leadGuest={draft.leadGuest}
          additionalGuests={draft.additionalGuests}
          onEditGuests={handleEditGuests}
        />

        <PaymentMethodPanel
          method={paymentMethod}
          cardDetails={cardDetails}
          disclaimerText="Payment timing, deposits, and local taxes depend on the selected rate and property policy. This prototype does not process payments."
          onChangeMethod={setPaymentMethod}
          onChangeCardField={handleChangeCardField}
        />
      </CheckoutLayout>

      <BookingResultModal
        result={bookingResult}
        successTitle="Your stay is reserved!"
        successDescription="Your reservation was completed successfully. Your confirmation and stay details are ready."
        onClose={handleCloseResult}
        onViewBookings={handleViewBookings}
        onBackToTravel={handleBackToTravel}
        onRetry={handleConfirmAndPay}
      />
    </>
  );
}
