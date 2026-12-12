import { Backpack, Briefcase, Luggage } from "lucide-react";
import type {
  BaggageOptionId,
  BaggageSelectorProps,
} from "../../types/flightCheckout.types";
import styles from "./BaggageSelector.module.css";

function renderBagIcon(id: BaggageOptionId) {
  switch (id) {
    case "personal":
      return <Backpack size={17} strokeWidth={1.9} />;
    case "cabin":
      return <Briefcase size={17} strokeWidth={1.9} />;
    case "checked":
      return <Luggage size={17} strokeWidth={1.9} />;
  }
}

export function BaggageSelector({
  options,
  selectedIds,
  onToggleOption,
}: BaggageSelectorProps) {
  return (
    <div className={styles.panel}>
      <h2>Baggage for your journey</h2>
      <p className={styles.muted}>
        Allowance is per traveller, for each direction.
      </p>

      {options.map((option) => {
        const isIncluded = Boolean(option.includedByDefault);
        const isSelected = isIncluded || selectedIds.includes(option.id);

        return (
          <button
            key={option.id}
            type="button"
            disabled={isIncluded}
            aria-pressed={isSelected}
            className={[styles.option, isSelected ? styles.selected : ""]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onToggleOption(option.id)}
          >
            <span className={styles.iconBox} aria-hidden="true">
              {renderBagIcon(option.id)}
            </span>

            <div className={styles.body}>
              <strong>{option.name}</strong>
              <p>{option.description}</p>
            </div>

            {isIncluded ? (
              <span className={styles.pill}>Included</span>
            ) : (
              <div className={styles.price}>
                +${option.price}
                {option.priceUnit ? ` ${option.priceUnit}` : ""}
              </div>
            )}
          </button>
        );
      })}

      <div className={styles.note}>
        Baggage rules and dimensions vary by airline and route. Confirm the
        final allowance on the airline’s fare conditions.
      </div>
    </div>
  );
}
