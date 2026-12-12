import { ArrowRight } from "lucide-react";
import type { DestinationGridProps } from "../../types/home.types";
import { DestinationCard } from "../DestinationCard/DestinationCard";
import styles from "./DestinationGrid.module.css";

export function DestinationGrid({
  destinations,
  onSelectDestination,
  onExploreAll,
}: DestinationGridProps) {
  return (
    <section className={styles.section} id="destinations">
      <div className={styles.top}>
        <div>
          <div className={styles.kicker}>THE WORLD IS WAITING</div>
          <h2>Where will you go next?</h2>
          <p>Handpicked places for your next great story.</p>
        </div>

        <button
          type="button"
          className={styles.exploreBtn}
          onClick={onExploreAll}
        >
          <span>Explore all destinations</span>
          <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.grid}>
        {destinations.map((destination) => (
          <DestinationCard
            key={destination.id}
            destination={destination}
            onSelect={onSelectDestination}
          />
        ))}
      </div>
    </section>
  );
}
