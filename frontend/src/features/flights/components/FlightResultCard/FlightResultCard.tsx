import { Plane } from "lucide-react";
import type {
  FlightBadgeTone,
  FlightResultCardProps,
} from "../../types/flights.types";
import styles from "./FlightResultCard.module.css";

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

function getBadgeClass(tone: FlightBadgeTone = "success"): string {
  switch (tone) {
    case "blue":
      return styles.badgeBlue;
    case "neutral":
      return styles.badgeNeutral;
    case "success":
    default:
      return styles.badgeSuccess;
  }
}

export function FlightResultCard({
  flight,
  tripType,
  onSelect,
}: FlightResultCardProps) {
  const stopsText =
    flight.stops === 0
      ? "Nonstop"
      : `${flight.stops} stop${flight.stops > 1 ? "s" : ""}`;

  return (
    <article className={styles.card}>
      <div className={styles.airlineRow}>
        <span className={styles.airlineMark} aria-hidden="true">
          <Plane size={17} strokeWidth={1.9} />
        </span>
        <div className={styles.airlineName}>
          {flight.airline}
          <small>
            {flight.flight_number} · {flight.aircraft}
          </small>
        </div>
        {flight.badgeLabel ? (
          <span
            className={`${styles.badge} ${getBadgeClass(flight.badgeTone)}`}
          >
            {flight.badgeLabel}
          </span>
        ) : null}
      </div>

      <div className={styles.route}>
        <div className={styles.time}>
          <strong>{formatClock(flight.departure_time)}</strong>
          <small>
            {flight.origin} · {flight.originCity}
          </small>
        </div>

        <div className={styles.routeLine}>
          <div className={styles.routeMeta}>
            {stopsText} · {flight.durationLabel}
          </div>
          <div className={styles.line}>
            <span className={styles.planeIcon} aria-hidden="true">
              <Plane size={13} strokeWidth={2} />
            </span>
          </div>
          <div className={styles.routeMeta}>
            {flight.connectionCity
              ? `Connection in ${flight.connectionCity}`
              : "Direct flight"}
          </div>
        </div>

        <div className={`${styles.time} ${styles.timeRight}`}>
          <strong>{formatClock(flight.arrival_time)}</strong>
          <small>
            {flight.destination} · {flight.destinationCity}
            {flight.arrivalDayOffset ? ` +${flight.arrivalDayOffset}` : ""}
          </small>
        </div>

        <div className={styles.routePrice}>
          <small>
            {tripType === "one-way" ? "One way" : "Round trip"} · per person
          </small>
          <strong>${flight.pricePerPerson}</strong>
          <span>Taxes included</span>
          <button
            type="button"
            className={styles.chooseBtn}
            onClick={() => onSelect(flight)}
          >
            Select flight
          </button>
        </div>
      </div>

      <div className={styles.details}>
        <span>
          <b>Cabin:</b> {flight.cabinClass}
        </span>
        <span>
          <b>Baggage:</b> {flight.baggageLabel}
        </span>
        <span className={flight.isFlexible ? styles.flexible : ""}>
          {flight.fareNote}
        </span>
      </div>
    </article>
  );
}
