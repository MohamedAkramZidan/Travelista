import type { BookingOptionsPanelProps } from "../../types/flightCheckout.types";
import styles from "./BookingOptionsPanel.module.css";

export function BookingOptionsPanel({
  title,
  subtitle,
  options,
  selectedIds,
  onToggle,
}: BookingOptionsPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>{title}</h2>
      <p className={styles.muted}>{subtitle}</p>

      {options.map((option) => {
        const isSelected = selectedIds.includes(option.id);

        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={isSelected}
            className={[styles.option, isSelected ? styles.selected : ""]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onToggle(option.id)}
          >
            <input
              type="checkbox"
              checked={isSelected}
              readOnly
              tabIndex={-1}
            />
            <div className={styles.body}>
              <strong>{option.title}</strong>
              <p>{option.description}</p>
            </div>
            {option.price !== undefined ? (
              <div className={styles.price}>
                ${option.price}
                {option.perPerson ? " / person" : ""}
              </div>
            ) : option.badgeLabel ? (
              <span className={styles.pill}>{option.badgeLabel}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
