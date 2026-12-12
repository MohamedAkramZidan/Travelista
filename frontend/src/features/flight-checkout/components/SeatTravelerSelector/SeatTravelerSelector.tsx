import { ArrowLeft, ArrowRight } from "lucide-react";
import type { SeatTravelerSelectorProps } from "../../types/flightCheckout.types";
import styles from "./SeatTravelerSelector.module.css";

export function SeatTravelerSelector({
  travelerLabels,
  activeTravelerIndex,
  segmentSelections,
  onSelectTraveler,
  onBack,
  onContinue,
}: SeatTravelerSelectorProps) {
  return (
    <>
      <div className={styles.panel}>
        <h2>Travellers</h2>
        <p className={styles.muted}>
          Assign one seat per traveller, per segment. Selecting a seat again
          removes it.
        </p>

        <div className={styles.travellerTabs}>
          {travelerLabels.map((label, index) => {
            const assignedSeat = segmentSelections.find(
              (sel) => sel.travelerIndex === index
            );
            return (
              <button
                key={label}
                type="button"
                className={[
                  styles.travellerBtn,
                  activeTravelerIndex === index ? styles.activeTab : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => onSelectTraveler(index)}
              >
                <span>{label}</span>
                {assignedSeat ? (
                  <span className={styles.seatTag}>
                    {assignedSeat.seat_number}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.backBtn} onClick={onBack}>
          <ArrowLeft size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Back to baggage</span>
        </button>

        <button
          type="button"
          className={styles.continueBtn}
          onClick={onContinue}
        >
          <span>Continue to travellers</span>
          <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
