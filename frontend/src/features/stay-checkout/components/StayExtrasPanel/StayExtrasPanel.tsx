import type { StayExtrasPanelProps } from "../../types/stayCheckout.types";
import styles from "../RoomPolicyPanel/RoomPolicyPanel.module.css";

export function StayExtrasPanel({
  options,
  selectedIds,
  onToggle,
}: StayExtrasPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Enhance your stay</h2>
      <p className={styles.muted}>Optional extras provided by the property.</p>

      {options.map((option) => {
        const isSelected = selectedIds.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={isSelected}
            className={[
              styles.option,
              isSelected ? styles.optionSelected : "",
            ]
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
            <span className={styles.price}>+${option.price}</span>
          </button>
        );
      })}
    </div>
  );
}
