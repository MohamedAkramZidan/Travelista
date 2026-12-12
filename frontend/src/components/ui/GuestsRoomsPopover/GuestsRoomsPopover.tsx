import type { StayOccupancy } from "../../../types/travel";
import styles from "../TravelerClassPopover/TravelerClassPopover.module.css";

export interface GuestsRoomsPopoverProps {
  isOpen: boolean;
  occupancy: StayOccupancy;
  onChangeOccupancy: (occupancy: StayOccupancy) => void;
  onClose: () => void;
  className?: string;
}

const OCCUPANCY_ROWS: readonly {
  key: keyof StayOccupancy;
  label: string;
  hint: string;
  min: number;
  max: number;
}[] = [
  { key: "adults", label: "Adults", hint: "Age 18 or above", min: 1, max: 8 },
  { key: "children", label: "Children", hint: "Ages 0–17", min: 0, max: 6 },
  { key: "rooms", label: "Rooms", hint: "Number of rooms", min: 1, max: 6 },
];

export function GuestsRoomsPopover({
  isOpen,
  occupancy,
  onChangeOccupancy,
  onClose,
  className,
}: GuestsRoomsPopoverProps) {
  if (!isOpen) return null;

  const totalGuests = occupancy.adults + occupancy.children;

  function stepValue(key: keyof StayOccupancy, delta: 1 | -1) {
    const row = OCCUPANCY_ROWS.find((item) => item.key === key);
    if (!row) return;

    const nextValue = occupancy[key] + delta;
    if (nextValue < row.min || nextValue > row.max) return;
    if (key !== "rooms" && delta > 0 && totalGuests >= 8) return;

    onChangeOccupancy({
      ...occupancy,
      [key]: nextValue,
    });
  }

  return (
    <div
      className={[styles.popover, className ?? ""].filter(Boolean).join(" ")}
      role="dialog"
      aria-label="Guests and rooms"
    >
      <div className={styles.head}>
        <strong>Who’s staying?</strong>
        <span>Up to 8 guests</span>
      </div>

      {OCCUPANCY_ROWS.map((row) => {
        const count = occupancy[row.key];
        const decrementDisabled = count <= row.min;
        const incrementDisabled =
          count >= row.max || (row.key !== "rooms" && totalGuests >= 8);

        return (
          <div key={row.key} className={styles.row}>
            <div className={styles.info}>
              <strong>{row.label}</strong>
              <small>{row.hint}</small>
            </div>
            <div className={styles.counter}>
              <button
                type="button"
                aria-label={`Remove ${row.label.toLowerCase()}`}
                disabled={decrementDisabled}
                onClick={() => stepValue(row.key, -1)}
              >
                −
              </button>
              <strong>{count}</strong>
              <button
                type="button"
                aria-label={`Add ${row.label.toLowerCase()}`}
                disabled={incrementDisabled}
                onClick={() => stepValue(row.key, 1)}
              >
                +
              </button>
            </div>
          </div>
        );
      })}

      <div className={styles.bottom}>
        <span className={styles.note}>Up to 6 rooms per booking.</span>
        <button type="button" className={styles.doneBtn} onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
