import type {
  AdditionalTravellersPanelProps,
  TravelerDetails,
} from "../../types/flightCheckout.types";
import styles from "./AdditionalTravellersPanel.module.css";

function isComplete(t: TravelerDetails): boolean {
  return Boolean(
    t.firstName.trim() &&
      t.lastName.trim() &&
      t.dateOfBirth &&
      t.gender &&
      t.nationality &&
      t.documentNumber.trim() &&
      t.expiryDate
  );
}

export function AdditionalTravellersPanel({
  travelers,
  activeIndex,
  showMissingAlert = false,
  onSelectTraveler,
}: AdditionalTravellersPanelProps) {
  const others = travelers.filter((t) => t.index !== activeIndex);
  if (others.length === 0) return null;

  const incompleteCount = travelers.filter((t) => !isComplete(t)).length;

  return (
    <div className={styles.panel}>
      <h2>All travellers ({travelers.length} required)</h2>
      <p className={styles.muted}>
        Details are mandatory for every adult, child, and infant on this
        booking.
      </p>

      {showMissingAlert && incompleteCount > 0 ? (
        <div className={styles.missingAlert} role="alert">
          Please complete the required details for all {travelers.length}{" "}
          travellers before continuing.
        </div>
      ) : null}

      {others.map((traveler) => {
        const complete = isComplete(traveler);
        const fullName = [traveler.firstName, traveler.lastName]
          .filter(Boolean)
          .join(" ")
          .trim();

        return (
          <div
            key={traveler.index}
            className={[
              styles.row,
              showMissingAlert && !complete ? styles.rowIncomplete : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div>
              <strong>Traveller {traveler.index + 1} · Adult</strong>
              <p>
                {fullName || "Required details"} ·{" "}
                {complete ? (
                  <span className={styles.completeText}>Details completed</span>
                ) : (
                  <span
                    className={
                      showMissingAlert ? styles.incompleteText : undefined
                    }
                  >
                    Details required
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => onSelectTraveler(traveler.index)}
            >
              {complete ? "Edit details" : "Add details"}
            </button>
          </div>
        );
      })}
    </div>
  );
}
