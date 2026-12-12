import { ArrowUpRight } from "lucide-react";
import type { BookingsSidebarProps } from "../../types/bookings.types";
import styles from "./BookingsSidebar.module.css";

function getInitials(fullName: string): string {
  return fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

export function BookingsSidebar({
  user,
  savedTravellersCount,
  onManageProfile,
  onContactSupport,
}: BookingsSidebarProps) {
  const displayName = user?.full_name ?? "Ahmed Abdellatif";

  return (
    <aside className={styles.sidebar} aria-label="Travel summary">
      <div className={styles.sideCard}>
        <h3>Traveller profile</h3>
        <div className={styles.traveller}>
          <span className={styles.avatar}>{getInitials(displayName)}</span>
          <div>
            <strong>{displayName}</strong>
            <small>Personal account</small>
          </div>
        </div>
        <div className={styles.sideRow}>
          <span>Saved travellers</span>
          <strong>{savedTravellersCount}</strong>
        </div>
        <div className={styles.sideRow}>
          <span>Travel documents</span>
          <strong>Up to date</strong>
        </div>
        <button
          type="button"
          className={styles.sideLink}
          onClick={onManageProfile}
        >
          <span>Manage profile</span>
          <ArrowUpRight size={12} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.sideCard}>
        <h3>Before you travel</h3>
        <div className={styles.sideRow}>
          <span>Upcoming departure</span>
          <strong>In 37 days</strong>
        </div>
        <div className={styles.sideRow}>
          <span>Online check-in</span>
          <strong>Not open yet</strong>
        </div>
        <div className={styles.sideRow}>
          <span>Hotel check-in</span>
          <strong>14 Jan · 3:00 PM</strong>
        </div>
        <button
          type="button"
          className={styles.sideLink}
          onClick={onContactSupport}
        >
          <span>View travel checklist</span>
          <ArrowUpRight size={12} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.supportCard}>
        <h3>Need a hand?</h3>
        <p>
          Questions about a reservation or need to make a change? Our support
          team can help.
        </p>
        <button
          type="button"
          className={styles.supportBtn}
          onClick={onContactSupport}
        >
          Contact support
        </button>
      </div>
    </aside>
  );
}
