import { ArrowUpRight } from "lucide-react";
import type { RecentlyCompletedListProps } from "../../types/bookings.types";
import styles from "./RecentlyCompletedList.module.css";

export function RecentlyCompletedList({
  items,
  onViewAllHistory,
}: RecentlyCompletedListProps) {
  if (items.length === 0) return null;

  return (
    <div className={styles.section}>
      <div className={styles.head}>
        <div>
          <h2>Recently completed</h2>
          <p>Your previous travel at a glance.</p>
        </div>
        <button
          type="button"
          className={styles.linkBtn}
          onClick={onViewAllHistory}
        >
          <span>View all history</span>
          <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      {items.map((item) => (
        <div key={item.id} className={styles.row}>
          <span className={styles.dot} aria-hidden="true" />
          <div className={styles.copy}>
            <strong>{item.title}</strong>
            <small>{item.subtitle}</small>
          </div>
          <span className={styles.price}>${item.amount.toFixed(2)}</span>
          <span className={styles.status}>{item.statusLabel}</span>
        </div>
      ))}
    </div>
  );
}
