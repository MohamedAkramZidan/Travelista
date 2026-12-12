import type { FareBundleSelectorProps } from "../../types/flightCheckout.types";
import styles from "./FareBundleSelector.module.css";

export function FareBundleSelector({
  bundles,
  selectedBundleId,
  travelersCount,
  onSelectBundle,
}: FareBundleSelectorProps) {
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <div>
          <h2>Choose your fare</h2>
          <p className={styles.muted}>
            Compare what’s included before you continue.
          </p>
        </div>
        <span className={styles.pill}>
          {travelersCount} traveller{travelersCount === 1 ? "" : "s"}
        </span>
      </div>

      {bundles.map((bundle) => {
        const isSelected = bundle.id === selectedBundleId;
        return (
          <button
            key={bundle.id}
            type="button"
            className={[styles.option, isSelected ? styles.selected : ""]
              .filter(Boolean)
              .join(" ")}
            aria-pressed={isSelected}
            onClick={() => onSelectBundle(bundle.id)}
          >
            <input
              type="radio"
              name="fare-bundle"
              checked={isSelected}
              readOnly
              tabIndex={-1}
            />
            <div className={styles.body}>
              <div className={styles.titleRow}>
                <strong>{bundle.name}</strong>
                {bundle.badge ? (
                  <span className={styles.pill}>{bundle.badge}</span>
                ) : null}
              </div>
              <p className={styles.desc}>{bundle.description}</p>
              {bundle.highlight ? (
                <p className={styles.highlight}>{bundle.highlight}</p>
              ) : null}
            </div>
            <div className={styles.price}>
              {bundle.priceDelta === 0 ? "$0" : `+$${bundle.priceDelta}`}
            </div>
          </button>
        );
      })}
    </div>
  );
}
