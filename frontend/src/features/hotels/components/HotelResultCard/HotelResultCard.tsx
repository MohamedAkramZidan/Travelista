import type { HotelResultCardProps } from "../../types/hotels.types";
import styles from "./HotelResultCard.module.css";

export function HotelResultCard({
  hotel,
  nights,
  adults,
  onViewRooms,
}: HotelResultCardProps) {
  const stayNights = Math.max(1, nights);
  const totalPrice = hotel.pricePerNight * stayNights;

  return (
    <article className={styles.card}>
      <div className={styles.imageWrap}>
        <img src={hotel.imageSrc} alt={hotel.imageAlt} />
        {hotel.photoBadge ? (
          <span className={styles.photoBadge}>{hotel.photoBadge}</span>
        ) : null}
      </div>

      <div className={styles.info}>
        <div className={styles.location}>
          {hotel.neighbourhood} · {hotel.city}
        </div>
        <h3>{hotel.name}</h3>
        <div className={styles.rating}>
          <strong>{hotel.reviewScore.toFixed(1)}</strong>
          <b>{hotel.reviewLabel}</b>
          <small> · {hotel.reviewCount} reviews</small>
        </div>

        <div className={styles.amenities}>
          {hotel.amenities.map((amenity) => (
            <span key={amenity}>
              <i aria-hidden="true" />
              {amenity}
            </span>
          ))}
        </div>

        {hotel.freeCancellation ? (
          <div className={styles.freeCancel}>✓ Free cancellation available</div>
        ) : null}
      </div>

      <div className={styles.priceBox}>
        <div className={styles.availability}>{hotel.availabilityNote}</div>
        <div className={styles.from}>
          {stayNights} night{stayNights === 1 ? "" : "s"}, {adults} adult
          {adults === 1 ? "" : "s"}
        </div>
        <div className={styles.price}>${totalPrice.toLocaleString()}</div>
        <div className={styles.tax}>Includes taxes and fees</div>
        <button
          type="button"
          className={styles.viewBtn}
          onClick={() => onViewRooms(hotel)}
        >
          View rooms
        </button>
      </div>
    </article>
  );
}
