import { Home } from "lucide-react";
import type { StayReviewPanelProps } from "../../types/stayCheckout.types";
import styles from "./StayReviewPanel.module.css";

function formatLongDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function StayReviewPanel({ draft }: StayReviewPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Review your stay</h2>

      <div className={styles.hotelRow}>
        <div className={styles.thumb}>
          {draft.hotel.imageSrc ? (
            <img src={draft.hotel.imageSrc} alt={draft.hotel.name} />
          ) : (
            <Home size={24} strokeWidth={1.8} />
          )}
        </div>
        <div className={styles.hotelMeta}>
          <strong>{draft.hotel.name}</strong>
          <p className={styles.muted}>
            {draft.hotel.city}, {draft.hotel.country} · {draft.roomName}
          </p>
          <span className={styles.pill}>Breakfast included</span>
        </div>
      </div>

      <div className={styles.row} style={{ marginTop: "18px" }}>
        <span>Check-in</span>
        <b>{formatLongDate(draft.checkIn)}</b>
      </div>
      <div className={styles.row}>
        <span>Check-out</span>
        <b>{formatLongDate(draft.checkOut)}</b>
      </div>
      <div className={styles.row}>
        <span>Guests</span>
        <b>
          {draft.adults} adult{draft.adults === 1 ? "" : "s"} · {draft.rooms}{" "}
          room{draft.rooms === 1 ? "" : "s"}
        </b>
      </div>
      <div className={styles.row}>
        <span>Cancellation</span>
        <b className={styles.greenText}>Free until 15 Dec</b>
      </div>
    </div>
  );
}
