import { ArrowRight, Home } from "lucide-react";
import type { StaySummarySidebarProps } from "../../types/stayCheckout.types";
import styles from "./StaySummarySidebar.module.css";

function formatShortDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function StaySummarySidebar({
  draft,
  extrasTotal = 0,
  ctaLabel,
  disclaimerText = "Illustrative pricing · No payment processed",
  onContinue,
  onPreviewError,
}: StaySummarySidebarProps) {
  const grandTotal = draft.roomRateTotal + draft.taxesAndFees + extrasTotal;

  return (
    <aside className={styles.summary} aria-label="Stay summary">
      <h3>Stay summary</h3>

      <div className={styles.hotelCard}>
        <div className={styles.thumb}>
          {draft.hotel.imageSrc ? (
            <img src={draft.hotel.imageSrc} alt={draft.hotel.name} />
          ) : (
            <Home size={20} strokeWidth={1.8} />
          )}
        </div>
        <div className={styles.hotelMeta}>
          <b>{draft.hotel.name}</b>
          <div className={styles.muted}>
            {draft.hotel.city}, {draft.hotel.country}
          </div>
          <span className={styles.pill}>{draft.roomName}</span>
        </div>
      </div>

      <div className={styles.row}>
        <span>Check-in</span>
        <b>{formatShortDate(draft.checkIn)}</b>
      </div>
      <div className={styles.row}>
        <span>Check-out</span>
        <b>{formatShortDate(draft.checkOut)}</b>
      </div>
      <div className={styles.row}>
        <span>Length of stay</span>
        <b>
          {draft.nights} night{draft.nights === 1 ? "" : "s"}
        </b>
      </div>
      <div className={styles.row}>
        <span>Guests</span>
        <b>
          {draft.adults} adult{draft.adults === 1 ? "" : "s"} · {draft.rooms}{" "}
          room{draft.rooms === 1 ? "" : "s"}
        </b>
      </div>
      <div className={styles.row}>
        <span>Room rate</span>
        <b>${draft.roomRateTotal.toFixed(2)}</b>
      </div>
      <div className={styles.row}>
        <span>Taxes &amp; fees</span>
        <b>${draft.taxesAndFees.toFixed(2)}</b>
      </div>
      {extrasTotal > 0 ? (
        <div className={styles.row}>
          <span>Stay options</span>
          <b>${extrasTotal.toFixed(2)}</b>
        </div>
      ) : null}

      <div className={styles.total}>
        <span>Total ({draft.hotel.currency})</span>
        <strong>${grandTotal.toFixed(2)}</strong>
      </div>

      <button type="button" className={styles.cta} onClick={onContinue}>
        <span>{ctaLabel}</span>
        <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
      </button>

      {onPreviewError ? (
        <button
          type="button"
          className={styles.previewErrorBtn}
          onClick={onPreviewError}
        >
          Preview payment error state
        </button>
      ) : null}

      <div className={styles.disclaimer}>{disclaimerText}</div>
    </aside>
  );
}
