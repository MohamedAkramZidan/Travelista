import type { LeadGuestFormPanelProps } from "../../types/stayCheckout.types";
import styles from "./LeadGuestFormPanel.module.css";

export function LeadGuestFormPanel({
  leadGuest,
  errors,
  onChange,
}: LeadGuestFormPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Who’s checking in?</h2>
      <p className={styles.muted}>
        Enter the lead guest’s details as they appear on their ID.
      </p>

      <div className={styles.fieldGrid}>
        <div
          className={[styles.field, errors.firstName ? styles.fieldError : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor="guest-first-name">FIRST NAME *</label>
          <input
            id="guest-first-name"
            placeholder="First name"
            value={leadGuest.firstName}
            onChange={(e) => onChange("firstName", e.target.value)}
          />
          {errors.firstName ? (
            <span className={styles.errorText}>{errors.firstName}</span>
          ) : null}
        </div>

        <div
          className={[styles.field, errors.lastName ? styles.fieldError : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor="guest-last-name">LAST NAME *</label>
          <input
            id="guest-last-name"
            placeholder="Last name"
            value={leadGuest.lastName}
            onChange={(e) => onChange("lastName", e.target.value)}
          />
          {errors.lastName ? (
            <span className={styles.errorText}>{errors.lastName}</span>
          ) : null}
        </div>

        <div
          className={[styles.field, errors.email ? styles.fieldError : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor="guest-email">EMAIL ADDRESS *</label>
          <input
            id="guest-email"
            type="email"
            placeholder="you@example.com"
            value={leadGuest.email}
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
          <label htmlFor="guest-phone">PHONE NUMBER *</label>
          <input
            id="guest-phone"
            type="tel"
            placeholder="+20 100 000 0000"
            value={leadGuest.phone}
            onChange={(e) => onChange("phone", e.target.value)}
          />
          {errors.phone ? (
            <span className={styles.errorText}>{errors.phone}</span>
          ) : null}
        </div>

        <div
          className={[
            styles.field,
            errors.nationality ? styles.fieldError : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor="guest-nationality">NATIONALITY *</label>
          <select
            id="guest-nationality"
            value={leadGuest.nationality}
            onChange={(e) => onChange("nationality", e.target.value)}
          >
            <option value="">Select nationality</option>
            <option value="Egyptian">Egyptian</option>
            <option value="British">British</option>
            <option value="Turkish">Turkish</option>
            <option value="Emirati">Emirati</option>
          </select>
          {errors.nationality ? (
            <span className={styles.errorText}>{errors.nationality}</span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor="guest-residence">COUNTRY OF RESIDENCE *</label>
          <select
            id="guest-residence"
            value={leadGuest.countryOfResidence}
            onChange={(e) => onChange("countryOfResidence", e.target.value)}
          >
            <option value="Egypt">Egypt</option>
            <option value="Türkiye">Türkiye</option>
            <option value="United Kingdom">United Kingdom</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
    </div>
  );
}
