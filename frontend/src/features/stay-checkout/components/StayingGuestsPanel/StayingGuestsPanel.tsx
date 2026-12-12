import { useState } from "react";
import type { StayingGuestsPanelProps } from "../../types/stayCheckout.types";
import styles from "./StayingGuestsPanel.module.css";

const ARRIVAL_TIMES = [
  "Between 14:00 and 15:00",
  "Between 15:00 and 18:00",
  "After 18:00",
] as const;

export function StayingGuestsPanel({
  leadGuestName,
  adultsCount,
  additionalGuests,
  arrivalTime,
  onUpdateAdditionalGuest,
  onChangeArrivalTime,
}: StayingGuestsPanelProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  return (
    <div className={styles.panel}>
      <h2>Who’s staying?</h2>
      <p className={styles.muted}>
        Add the names of all guests if required by the property.
      </p>

      <div className={`${styles.option} ${styles.selected}`}>
        <div className={styles.body}>
          <strong>Guest 1 · Main guest</strong>
          <p>
            {leadGuestName || "Lead guest"} · {adultsCount} adult
            {adultsCount === 1 ? "" : "s"}
          </p>
        </div>
        <span className={styles.pill}>Lead guest</span>
      </div>

      {additionalGuests.map((guest) => {
        const isEditing = editingIndex === guest.index;
        return (
          <div key={guest.index} className={styles.option}>
            <div className={styles.body}>
              <strong>Guest {guest.index + 1}</strong>
              {isEditing ? (
                <input
                  type="text"
                  className={styles.editInput}
                  placeholder="Guest full name"
                  value={guest.fullName}
                  onChange={(e) =>
                    onUpdateAdditionalGuest(guest.index, e.target.value)
                  }
                />
              ) : (
                <p>
                  {guest.fullName || "Name not added"} · {guest.roleLabel}
                </p>
              )}
            </div>
            <button
              type="button"
              className={styles.editBtn}
              onClick={() =>
                setEditingIndex(isEditing ? null : guest.index)
              }
            >
              {isEditing ? "Save guest" : "Add guest details"}
            </button>
          </div>
        );
      })}

      <div className={styles.field}>
        <label htmlFor="arrival-time">ARRIVAL TIME (OPTIONAL)</label>
        <select
          id="arrival-time"
          value={arrivalTime}
          onChange={(e) => onChangeArrivalTime(e.target.value)}
        >
          {ARRIVAL_TIMES.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.note}>
        The property may request a passport or national ID at check-in. Document
        requirements depend on local regulations and property policy.
      </div>
    </div>
  );
}
