import { useEffect, useRef } from "react";
import { ArrowUpRight, BedDouble, Plane, X } from "lucide-react";
import type { CityPreviewModalProps } from "../../types/home.types";
import styles from "./CityPreviewModal.module.css";

export function CityPreviewModal({
  destination,
  onClose,
  onBookFlight,
  onBookStay,
}: CityPreviewModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!destination) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [destination, onClose]);

  if (!destination) return null;

  return (
    <div
      className={styles.backdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="city-modal-title"
      >
        <button
          ref={closeButtonRef}
          type="button"
          className={styles.closeBtn}
          aria-label="Close destination preview"
          onClick={onClose}
        >
          <X size={18} strokeWidth={2.2} />
        </button>

        <div className={styles.imageWrap}>
          <img
            src={destination.imageSrc}
            alt={`${destination.city}, ${destination.country}`}
          />
          <span className={styles.country}>{destination.country}</span>
        </div>

        <div className={styles.content}>
          <div className={styles.kicker}>YOUR NEXT DESTINATION</div>
          <h2 id="city-modal-title">Discover {destination.city}</h2>
          <p className={styles.description}>{destination.description}</p>

          <h3>How would you like to explore?</h3>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.choice}
              onClick={() => onBookFlight(destination)}
            >
              <span className={styles.choiceIcon} aria-hidden="true">
                <Plane size={19} strokeWidth={2} />
              </span>
              <span className={styles.choiceCopy}>
                <strong>Book a flight</strong>
                <small>Find flights to this destination</small>
              </span>
              <ArrowUpRight
                className={styles.choiceArrow}
                size={16}
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              className={styles.choice}
              onClick={() => onBookStay(destination)}
            >
              <span
                className={`${styles.choiceIcon} ${styles.stayIcon}`}
                aria-hidden="true"
              >
                <BedDouble size={19} strokeWidth={2} />
              </span>
              <span className={styles.choiceCopy}>
                <strong>Book a stay</strong>
                <small>Discover hotels and places to stay</small>
              </span>
              <ArrowUpRight
                className={styles.choiceArrow}
                size={16}
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className={styles.foot}>
            You can change your destination and travel dates at any time.
          </div>
        </div>
      </section>
    </div>
  );
}
