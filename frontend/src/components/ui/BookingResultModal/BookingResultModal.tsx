import { useEffect, useState } from "react";
import { AlertCircle, Check, X } from "lucide-react";
import styles from "./BookingResultModal.module.css";

export interface BookingResultState {
  status: "success" | "error";
  referenceCode?: string;
}

export interface BookingResultModalProps {
  result: BookingResultState | null;
  successTitle?: string;
  successDescription?: string;
  onClose: () => void;
  onViewBookings: () => void;
  onBackToTravel: () => void;
  onRetry: () => void;
}

export function BookingResultModal({
  result,
  successTitle = "Your trip is booked!",
  successDescription = "Your reservation was completed successfully. Your confirmation and booking details are ready.",
  onClose,
  onViewBookings,
  onBackToTravel,
  onRetry,
}: BookingResultModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!result) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [result, onClose]);

  if (!result) return null;

  const isSuccess = result.status === "success";
  const refCode = result.referenceCode ?? "TRV-8K2M9P";

  function handleCopy() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(refCode);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-result-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={[styles.dialog, !isSuccess ? styles.errorDialog : ""]
          .filter(Boolean)
          .join(" ")}
      >
        <button
          type="button"
          className={styles.closeBtn}
          aria-label="Close"
          onClick={onClose}
        >
          <X size={16} strokeWidth={2.2} />
        </button>

        <div
          className={[
            styles.icon,
            isSuccess ? styles.iconSuccess : styles.iconError,
          ].join(" ")}
          aria-hidden="true"
        >
          {isSuccess ? (
            <Check size={32} strokeWidth={2.6} />
          ) : (
            <AlertCircle size={32} strokeWidth={2.4} />
          )}
        </div>

        <div className={styles.kicker}>
          {isSuccess ? "BOOKING CONFIRMED" : "BOOKING NOT COMPLETED"}
        </div>

        <h2 id="booking-result-title">
          {isSuccess ? successTitle : "We couldn’t complete your booking"}
        </h2>

        <p className={styles.desc}>
          {isSuccess
            ? successDescription
            : "Your payment or reservation could not be confirmed. No booking confirmation has been issued."}
        </p>

        {isSuccess ? (
          <div className={styles.reference}>
            <div>
              <small>BOOKING REFERENCE</small>
              <strong>{refCode}</strong>
            </div>
            <button
              type="button"
              className={styles.copyBtn}
              onClick={handleCopy}
            >
              {copied ? "COPIED" : "COPY"}
            </button>
          </div>
        ) : (
          <div className={styles.errorList}>
            <b>What you can do</b>
            <span>• Check your payment details and available balance.</span>
            <span>• Try another payment method or retry in a moment.</span>
            <span>• If the issue continues, contact Travelista support.</span>
          </div>
        )}

        <div className={styles.actions}>
          {isSuccess ? (
            <>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={onViewBookings}
              >
                View my bookings →
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={onBackToTravel}
              >
                Back to travel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={onRetry}
              >
                Try again ↻
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={onClose}
              >
                Change payment method
              </button>
            </>
          )}
        </div>

        <div className={styles.help}>
          {isSuccess
            ? "A confirmation email would be sent to the email address on your booking."
            : "If your bank shows a pending charge, verify its status before retrying."}
        </div>
      </section>
    </div>
  );
}
