import type { RoomPolicyPanelProps } from "../../types/stayCheckout.types";
import styles from "./RoomPolicyPanel.module.css";

function formatShortDay(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

export function RoomPolicyPanel({
  roomName,
  adultsCount,
  checkIn,
  checkOut,
}: RoomPolicyPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Your room &amp; cancellation policy</h2>
      <p className={styles.muted}>
        Review the room conditions before confirming.
      </p>

      <div className={styles.selectedCard}>
        <div>
          <strong>{roomName}</strong>
          <p>
            1 king bed · {adultsCount} guest{adultsCount === 1 ? "" : "s"} ·
            Breakfast included
          </p>
          <p className={styles.freeCancel}>
            Free cancellation until 15 Dec 2026
          </p>
        </div>
        <span className={styles.pill}>Selected</span>
      </div>

      <div className={styles.row} style={{ marginTop: "15px" }}>
        <span>Check-in</span>
        <b>{formatShortDay(checkIn)} · From 15:00</b>
      </div>
      <div className={styles.row}>
        <span>Check-out</span>
        <b>{formatShortDay(checkOut)} · Until 11:00</b>
      </div>
      <div className={styles.row}>
        <span>Cancellation</span>
        <b className={styles.rowGreen}>Free until 15 Dec</b>
      </div>
    </div>
  );
}
