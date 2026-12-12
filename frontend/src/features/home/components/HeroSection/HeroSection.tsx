import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import type { HeroSectionProps } from "../../types/home.types";
import styles from "./HeroSection.module.css";

export function HeroSection({
  onStartExploring,
  inspirationsTargetId = "destinations",
}: HeroSectionProps) {
  return (
    <section className={styles.hero}>
      <div
        className={styles.photo}
        role="img"
        aria-label="Mediterranean coastal destination"
      />
      <div className={styles.content}>
        <div className={styles.copy}>
          <div className={styles.eyebrow}>
            <i className={styles.dot} aria-hidden="true" />
            <span>Travel, made personal</span>
          </div>

          <h1>
            Go further.
            <br />
            <span>Feel right at home.</span>
          </h1>

          <p className={styles.subtitle}>
            Find the right flight, the right stay, and everything in between —
            all in one seamless booking experience.
          </p>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={onStartExploring}
            >
              <span>Start exploring</span>
              <ArrowUpRight size={15} strokeWidth={2.3} aria-hidden="true" />
            </button>
            <a className={styles.textLink} href={`#${inspirationsTargetId}`}>
              <span>Get inspired</span>
              <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
            </a>
          </div>

          <div className={styles.notes}>
            <span className={styles.noteItem}>
              <span className={styles.check} aria-hidden="true">
                <Check size={11} strokeWidth={2.8} />
              </span>
              Clear booking details
            </span>
            <span className={styles.noteItem}>
              <span className={styles.check} aria-hidden="true">
                <Check size={11} strokeWidth={2.8} />
              </span>
              Trips in one place
            </span>
          </div>
        </div>
      </div>

      <div className={styles.caption}>
        Find your somewhere.
        <small>Flights and stays, made simple.</small>
      </div>
    </section>
  );
}
