import type { FlightReviewPanelProps } from "../../types/flightCheckout.types";
import styles from "./FlightReviewPanel.module.css";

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

function formatLongDate(isoTime: string): string {
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) return "18 DEC 2026";
  return date
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .toUpperCase();
}

export function FlightReviewPanel({
  flight,
  fareLabel,
  baggageLabel,
  seatsLabel,
}: FlightReviewPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Review your flight</h2>
      <p className={styles.muted}>
        Check the details carefully before continuing to payment.
      </p>

      <div className={styles.route}>
        <div className={styles.routeTop}>
          <b>OUTBOUND · {formatLongDate(flight.departure_time)}</b>
          <span>
            {flight.stops === 0
              ? "Direct"
              : `${flight.stops} stop${flight.stops > 1 ? "s" : ""}`}{" "}
            · {flight.durationLabel}
          </span>
        </div>

        <div className={styles.routeMain}>
          <div>
            <strong>{formatClock(flight.departure_time)}</strong>
            <small>
              {flight.originCity} ({flight.origin})
            </small>
          </div>
          <div className={styles.routeMid}>
            {flight.airline} · {flight.flight_number}
            <div className={styles.line} />
            {flight.durationLabel}
          </div>
          <div className={styles.routeRight}>
            <strong>{formatClock(flight.arrival_time)}</strong>
            <small>
              {flight.destinationCity} ({flight.destination})
            </small>
          </div>
        </div>
      </div>

      <div className={styles.row}>
        <span>Fare</span>
        <b>{fareLabel}</b>
      </div>
      <div className={styles.row}>
        <span>Baggage</span>
        <b>{baggageLabel}</b>
      </div>
      <div className={styles.row}>
        <span>Seats</span>
        <b>{seatsLabel}</b>
      </div>
    </div>
  );
}
