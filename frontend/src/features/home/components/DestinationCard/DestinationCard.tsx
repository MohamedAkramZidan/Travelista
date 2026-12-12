import { ArrowUpRight } from "lucide-react";
import type { DestinationCardProps } from "../../types/home.types";
import styles from "./DestinationCard.module.css";

export function DestinationCard({
  destination,
  onSelect,
}: DestinationCardProps) {
  return (
    <button
      type="button"
      className={styles.card}
      onClick={() => onSelect(destination)}
      aria-haspopup="dialog"
    >
      <img
        className={styles.image}
        src={destination.imageSrc}
        alt={destination.imageAlt}
      />
      <span className={styles.tag}>{destination.tag}</span>
      <span className={styles.copy}>
        <strong>{destination.city}</strong>
        <small>{destination.country}</small>
      </span>
      <span className={styles.arrow} aria-hidden="true">
        <ArrowUpRight size={14} strokeWidth={2.2} />
      </span>
    </button>
  );
}
