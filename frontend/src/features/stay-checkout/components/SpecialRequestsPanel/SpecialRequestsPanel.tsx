import type { SpecialRequestsPanelProps } from "../../types/stayCheckout.types";
import styles from "../RoomPolicyPanel/RoomPolicyPanel.module.css";

export function SpecialRequestsPanel({
  value,
  onChange,
}: SpecialRequestsPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Requests for the property</h2>
      <div className={styles.field}>
        <label htmlFor="special-requests">SPECIAL REQUESTS (OPTIONAL)</label>
        <input
          id="special-requests"
          placeholder="e.g. Quiet room, away from the elevator"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <p className={styles.hint}>
        Requests are not guaranteed and depend on property availability.
      </p>
    </div>
  );
}
