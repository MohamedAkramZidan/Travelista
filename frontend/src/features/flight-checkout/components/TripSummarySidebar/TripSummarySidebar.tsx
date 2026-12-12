import { ArrowRight } from "lucide-react";
import type { TripSummarySidebarProps } from "../../types/flightCheckout.types";
import styles from "./TripSummarySidebar.module.css";

function formatClock(isoTime: string): string {
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) return isoTime;
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
}

function formatDayHeader(isoTime: string): string {
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) return "FRI, 18 DEC";
  return date
    .toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    })
    .toUpperCase();
}

export function TripSummarySidebar({
  flight,
  travelersCount,
  tripType,
  cabinClass,
  baseFareTotal,
  taxesAndFees,
  extrasTotal,
  extrasLabel = "Selected extras",
  displaySegment = "outbound",
  ctaLabel,
  disclaimerText = "No payment is taken in this design preview",
  onContinue,
  onPreviewError,
}: TripSummarySidebarProps) {
  const grandTotal = baseFareTotal + taxesAndFees + extrasTotal;
  const isReturnPreview = displaySegment === "return" && tripType !== "one-way";

  const fromCode = isReturnPreview ? flight.destination : flight.origin;
  const toCode = isReturnPreview ? flight.origin : flight.destination;
  const fromCity = isReturnPreview ? flight.destinationCity : flight.originCity;
  const toCity = isReturnPreview ? flight.originCity : flight.destinationCity;
  const fromClock = isReturnPreview ? "14:20" : formatClock(flight.departure_time);
  const toClock = isReturnPreview ? "16:30" : formatClock(flight.arrival_time);

  return (
    <aside className={styles.summary} aria-label="Trip summary">
      <h3>Trip summary</h3>

      <div className={styles.route}>
        <div className={styles.routeTop}>
          <span>
            {isReturnPreview
              ? "RETURN · FRI, 25 DEC"
              : `OUTBOUND · ${formatDayHeader(flight.departure_time)}`}
          </span>
          <span>{isReturnPreview ? "2h 10m" : flight.durationLabel}</span>
        </div>

        <div className={styles.routeMain}>
          <div>
            <strong>{fromCode}</strong>
            <small>
              {fromCity} · {fromClock}
            </small>
          </div>
          <div className={styles.routeMid}>
            {flight.stops === 0
              ? "Non-stop"
              : `${flight.stops} stop${flight.stops > 1 ? "s" : ""}`}
            <div className={styles.line} />
            {flight.stops === 0 ? "Direct" : flight.connectionCity ?? "Layover"}
          </div>
          <div className={styles.routeRight}>
            <strong>{toCode}</strong>
            <small>
              {toCity} · {toClock}
            </small>
          </div>
        </div>

        {tripType !== "one-way" ? (
          <div className={styles.routeTop}>
            <span>
              {isReturnPreview
                ? `OUTBOUND · ${formatDayHeader(flight.departure_time)}`
                : "RETURN · FRI, 25 DEC"}
            </span>
            <span>{isReturnPreview ? flight.durationLabel : "2h 10m"}</span>
          </div>
        ) : null}
      </div>

      <div className={styles.row}>
        <span>
          {travelersCount} adult{travelersCount === 1 ? "" : "s"} ·{" "}
          {tripType === "one-way" ? "One way" : "Round trip"}
        </span>
        <b>{cabinClass}</b>
      </div>
      <div className={styles.row}>
        <span>Flight fare</span>
        <b>${baseFareTotal.toFixed(2)}</b>
      </div>
      <div className={styles.row}>
        <span>Taxes &amp; fees</span>
        <b>${taxesAndFees.toFixed(2)}</b>
      </div>
      <div className={styles.row}>
        <span>{extrasLabel}</span>
        <b>${extrasTotal.toFixed(2)}</b>
      </div>

      <div className={styles.total}>
        <span>Total ({flight.currency})</span>
        <strong>${grandTotal.toFixed(2)}</strong>
      </div>

      <button type="button" className={styles.cta} onClick={onContinue}>
        <span>{ctaLabel}</span>
        <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
      </button>

      {onPreviewError ? (
        <button
          type="button"
          className={styles.previewErrorBtn}
          onClick={onPreviewError}
        >
          Preview payment error state
        </button>
      ) : null}

      <div className={styles.disclaimer}>{disclaimerText}</div>
    </aside>
  );
}
