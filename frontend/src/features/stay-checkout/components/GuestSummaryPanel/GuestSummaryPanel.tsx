import type { GuestSummaryPanelProps } from "../../types/stayCheckout.types";
import styles from "../StayReviewPanel/StayReviewPanel.module.css";

export function GuestSummaryPanel({
  leadGuest,
  additionalGuests,
  onEditGuests,
}: GuestSummaryPanelProps) {
  const leadName = [leadGuest.firstName, leadGuest.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={styles.panel}>
      <h2>Guest details</h2>

      <div className={styles.row} style={{ marginTop: "14px" }}>
        <span>{leadName || "Lead guest"}</span>
        <b>Lead guest</b>
      </div>

      {additionalGuests.map((guest) => (
        <div key={guest.index} className={styles.row}>
          <span>{guest.fullName || `Guest ${guest.index + 1}`}</span>
          <b>Guest {guest.index + 1}</b>
        </div>
      ))}

      <div className={styles.row}>
        <span>Contact</span>
        <b>{leadGuest.email || "sarah.mansour@example.com"}</b>
      </div>

      <button
        type="button"
        className={styles.editBtn}
        onClick={onEditGuests}
      >
        Edit guest details
      </button>
    </div>
  );
}
