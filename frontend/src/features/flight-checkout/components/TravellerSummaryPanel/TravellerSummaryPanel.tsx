import type { TravellerSummaryPanelProps } from "../../types/flightCheckout.types";
import styles from "../FlightReviewPanel/FlightReviewPanel.module.css";

function maskDocument(docNumber: string): string {
  const trimmed = docNumber.trim();
  if (!trimmed) return "Not provided";
  const tail = trimmed.slice(-4);
  return `Passport ending · ${tail}`;
}

export function TravellerSummaryPanel({
  travelers,
  contactEmail,
  onEditTravellers,
}: TravellerSummaryPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Traveller information</h2>

      {travelers.map((t, idx) => {
        const fullName = [t.firstName, t.lastName].filter(Boolean).join(" ");
        return (
          <div key={t.index}>
            <div
              className={styles.row}
              style={idx === 0 ? { marginTop: "15px" } : undefined}
            >
              <span>{fullName || `Traveller ${t.index + 1}`}</span>
              <b>Adult · {t.nationality || "EG"}</b>
            </div>
            {idx === 0 ? (
              <div className={styles.row}>
                <span>Document</span>
                <b>{maskDocument(t.documentNumber)}</b>
              </div>
            ) : null}
          </div>
        );
      })}

      <div className={styles.row}>
        <span>Contact</span>
        <b>{contactEmail || "sarah.mansour@example.com"}</b>
      </div>

      <button
        type="button"
        className={styles.editBtn}
        onClick={onEditTravellers}
      >
        Edit traveller details
      </button>
    </div>
  );
}
