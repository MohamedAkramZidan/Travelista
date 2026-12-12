import { CABIN_CLASSES, type CabinClass } from "../../../types/common";
import type { TravelerCounts } from "../../../types/travel";
import styles from "./TravelerClassPopover.module.css";

export interface TravelerClassPopoverProps {
  isOpen: boolean;
  travelers: TravelerCounts;
  cabinClass: CabinClass;
  onChangeTravelers: (travelers: TravelerCounts) => void;
  onChangeCabin: (cabinClass: CabinClass) => void;
  onClose: () => void;
  className?: string;
}

const PASSENGER_ROWS: readonly {
  key: keyof TravelerCounts;
  label: string;
  hint: string;
  min: number;
}[] = [
  { key: "adults", label: "Adults", hint: "Age 12 or above", min: 1 },
  { key: "children", label: "Children", hint: "Ages 2–11", min: 0 },
  { key: "infants", label: "Infants", hint: "Under 2 years", min: 0 },
];

export function TravelerClassPopover({
  isOpen,
  travelers,
  cabinClass,
  onChangeTravelers,
  onChangeCabin,
  onClose,
  className,
}: TravelerClassPopoverProps) {
  if (!isOpen) return null;

  const totalPassengers =
    travelers.adults + travelers.children + travelers.infants;

  function stepCount(key: keyof TravelerCounts, delta: 1 | -1) {
    const next = { ...travelers };
    if (delta < 0) {
      const min = key === "adults" ? 1 : 0;
      if (next[key] <= min) return;
      next[key] -= 1;
      if (key === "adults" && next.infants > next.adults) {
        next.infants = next.adults;
      }
    } else {
      if (totalPassengers >= 9) return;
      if (key === "infants" && next.infants >= next.adults) return;
      next[key] += 1;
    }
    onChangeTravelers(next);
  }

  return (
    <div
      className={[styles.popover, className ?? ""].filter(Boolean).join(" ")}
      role="dialog"
      aria-label="Travellers and cabin class"
    >
      <div className={styles.head}>
        <strong>Who’s travelling?</strong>
        <span>Up to 9 passengers</span>
      </div>

      {PASSENGER_ROWS.map((row) => {
        const count = travelers[row.key];
        const decrementDisabled = count <= row.min;
        const incrementDisabled =
          totalPassengers >= 9 ||
          (row.key === "infants" && travelers.infants >= travelers.adults);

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
                onClick={() => stepCount(row.key, -1)}
              >
                −
              </button>
              <strong>{count}</strong>
              <button
                type="button"
                aria-label={`Add ${row.label.toLowerCase()}`}
                disabled={incrementDisabled}
                onClick={() => stepCount(row.key, 1)}
              >
                +
              </button>
            </div>
          </div>
        );
      })}

      <div className={styles.cabinTitle}>Cabin class</div>
      <div className={styles.cabinOptions}>
        {CABIN_CLASSES.map((cabin) => (
          <button
            key={cabin}
            type="button"
            className={[
              styles.cabinOption,
              cabinClass === cabin ? styles.cabinActive : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onChangeCabin(cabin)}
          >
            {cabin === "First" ? "First class" : cabin}
          </button>
        ))}
      </div>

      <div className={styles.bottom}>
        <span className={styles.note}>Infants must travel with an adult.</span>
        <button type="button" className={styles.doneBtn} onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
