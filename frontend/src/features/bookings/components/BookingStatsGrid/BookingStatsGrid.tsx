import { Building2, Calendar, Plane } from "lucide-react";
import type { BookingStatsGridProps } from "../../types/bookings.types";
import styles from "./BookingStatsGrid.module.css";

export function BookingStatsGrid({
  upcomingCount,
  flightCount,
  hotelCount,
}: BookingStatsGridProps) {
  return (
    <section className={styles.overview} aria-label="Booking summary">
      <div className={styles.stat}>
        <span className={styles.statIcon} aria-hidden="true">
          <Calendar size={20} strokeWidth={1.8} />
        </span>
        <div>
          <strong>{upcomingCount}</strong>
          <small>Upcoming trips</small>
        </div>
      </div>

      <div className={styles.stat}>
        <span className={styles.statIcon} aria-hidden="true">
          <Plane size={20} strokeWidth={1.8} />
        </span>
        <div>
          <strong>{flightCount}</strong>
          <small>
            Flight booking{flightCount === 1 ? "" : "s"}
          </small>
        </div>
      </div>

      <div className={styles.stat}>
        <span className={styles.statIcon} aria-hidden="true">
          <Building2 size={20} strokeWidth={1.8} />
        </span>
        <div>
          <strong>{hotelCount}</strong>
          <small>
            Hotel reservation{hotelCount === 1 ? "" : "s"}
          </small>
        </div>
      </div>
    </section>
  );
}
