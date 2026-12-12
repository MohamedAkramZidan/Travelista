import type { ContactDetailsPanelProps } from "../../types/flightCheckout.types";
import styles from "../TravellerFormPanel/TravellerFormPanel.module.css";

export function ContactDetailsPanel({
  contact,
  errors,
  onChange,
}: ContactDetailsPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Contact details</h2>
      <p className={styles.muted}>
        Booking updates and e-tickets will be sent here.
      </p>

      <div className={styles.fieldGrid}>
        <div
          className={[styles.field, errors.email ? styles.fieldError : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor="contact-email">EMAIL ADDRESS *</label>
          <input
            id="contact-email"
            type="email"
            placeholder="you@example.com"
            value={contact.email}
            onChange={(e) => onChange("email", e.target.value)}
          />
          {errors.email ? (
            <span className={styles.errorText}>{errors.email}</span>
          ) : null}
        </div>

        <div
          className={[styles.field, errors.phone ? styles.fieldError : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor="contact-phone">PHONE NUMBER *</label>
          <input
            id="contact-phone"
            type="tel"
            placeholder="+20 100 000 0000"
            value={contact.phone}
            onChange={(e) => onChange("phone", e.target.value)}
          />
          {errors.phone ? (
            <span className={styles.errorText}>{errors.phone}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
