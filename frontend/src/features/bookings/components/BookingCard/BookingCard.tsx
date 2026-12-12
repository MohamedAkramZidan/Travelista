import { Calendar, Plane } from "lucide-react";
import type {
  BookingCardProps,
  BookingDisplayStatus,
} from "../../types/bookings.types";
import styles from "./BookingCard.module.css";

function getStatusClass(status: BookingDisplayStatus): string {
  if (status === "UPCOMING") return styles.statusUpcoming;
  if (status === "COMPLETED" || status === "CANCELLED") {
    return styles.statusNeutral;
  }
  return "";
}

export function BookingCard({
  booking,
  onViewDocument,
  onManage,
}: BookingCardProps) {
  const isFlight = booking.category === "flight";

  return (
    <article className={styles.card}>
      <div className={styles.top}>
        <span className={styles.kindIcon} aria-hidden="true">
          {isFlight ? (
            <Plane size={17} strokeWidth={1.8} />
          ) : (
            <Calendar size={17} strokeWidth={1.8} />
          )}
        </span>
        <div className={styles.typeLabel}>
          {isFlight ? booking.tripLabel : booking.nightsLabel}
          <small>
            {isFlight ? booking.airlineSubtitle : booking.hotelSubtitle}
          </small>
        </div>
        <span className={`${styles.status} ${getStatusClass(booking.status)}`}>
          {booking.status}
        </span>
      </div>

      <div className={styles.main}>
        <div>
          {isFlight ? (
            <>
              <div className={styles.route}>
                <div className={styles.routePoint}>
                  <strong>{booking.originCode}</strong>
                  <small>{booking.originCity}</small>
                </div>
                <div className={styles.routeLine}>
                  <span>{booking.durationLabel}</span>
                  <div className={styles.line}>
                    <span className={styles.planeIcon} aria-hidden="true">
                      <Plane size={12} strokeWidth={2} />
                    </span>
                  </div>
                  <span>{booking.outboundLabel}</span>
                </div>
                <div className={styles.routePoint}>
                  <strong>{booking.destinationCode}</strong>
                  <small>{booking.destinationCity}</small>
                </div>
              </div>
              <div className={styles.meta}>
                <span>
                  <b>Departure:</b> {booking.departureLabel}
                </span>
                <span>
                  <b>Return:</b> {booking.returnLabel}
                </span>
                <span>
                  <b>Passengers:</b> {booking.passengersLabel}
                </span>
                <span>
                  <b>Cabin:</b> {booking.cabinLabel}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className={styles.hotelSummary}>
                <img
                  className={styles.hotelThumb}
                  src={booking.imageSrc}
                  alt={booking.imageAlt}
                />
                <div>
                  <div className={styles.hotelLocation}>
                    {booking.locationLabel}
                  </div>
                  <div className={styles.hotelName}>{booking.hotelName}</div>
                  <div className={styles.hotelDates}>
                    <div>
                      <small>CHECK-IN</small>
                      <strong>{booking.checkIn}</strong>
                    </div>
                    <div>
                      <small>CHECK-OUT</small>
                      <strong>{booking.checkOut}</strong>
                    </div>
                    <div>
                      <small>GUESTS</small>
                      <strong>{booking.guestsLabel}</strong>
                    </div>
                  </div>
                </div>
              </div>
              <div className={styles.meta}>
                <span>
                  <b>Room:</b> {booking.roomLabel}
                </span>
                <span>
                  <b>Meal plan:</b> {booking.mealPlanLabel}
                </span>
                <span>
                  <b>Cancellation:</b> {booking.cancellationLabel}
                </span>
              </div>
            </>
          )}
        </div>

        <div className={styles.side}>
          <small className={styles.refLabel}>
            {isFlight ? "BOOKING REFERENCE" : "CONFIRMATION NUMBER"}
          </small>
          <strong className={styles.refValue}>{booking.reference}</strong>
          <small className={styles.totalLabel}>
            {isFlight ? "Total paid" : "Total price"}
          </small>
          <strong className={styles.total}>
            ${booking.totalPaid.toFixed(2)}
          </strong>
          <span className={styles.payment}>{booking.paymentStatusLabel}</span>
        </div>
      </div>

      <div className={styles.actions}>
        <small>Booked on {booking.bookedOn}</small>
        <div className={styles.actionGroup}>
          <button
            type="button"
            className={styles.textBtn}
            onClick={() => onViewDocument(booking)}
          >
            {isFlight ? "View e-ticket" : "View voucher"}
          </button>
          <button
            type="button"
            className={styles.outlineBtn}
            onClick={() => onManage(booking)}
          >
            {isFlight ? "Manage booking" : "Manage stay"}
          </button>
        </div>
      </div>
    </article>
  );
}
