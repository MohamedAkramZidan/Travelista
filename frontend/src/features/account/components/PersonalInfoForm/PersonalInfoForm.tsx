import type { FormEvent } from "react";
import type { PersonalInfoFormProps } from "../../types/account.types";
import styles from "../AccountForms.module.css";

export function PersonalInfoForm({
  profile,
  savedMessage,
  onChange,
  onSave,
}: PersonalInfoFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave();
  }

  return (
    <form onSubmit={handleSubmit}>
      {savedMessage ? (
        <div className={styles.savedBanner} role="status">
          {savedMessage}
        </div>
      ) : null}

      <div className={styles.panel}>
        <h2>Identity &amp; contact details</h2>
        <p className={styles.sub}>
          Keep your name and contact information up to date for faster
          checkouts.
        </p>

        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label htmlFor="acc-full-name">FULL NAME</label>
            <input
              id="acc-full-name"
              value={profile.fullName}
              onChange={(e) => onChange("fullName", e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="acc-email">EMAIL ADDRESS</label>
            <input
              id="acc-email"
              type="email"
              placeholder="you@example.com"
              value={profile.email}
              onChange={(e) => onChange("email", e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="acc-dob">DATE OF BIRTH</label>
            <input
              id="acc-dob"
              type="date"
              value={profile.dateOfBirth}
              onChange={(e) => onChange("dateOfBirth", e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="acc-phone">PHONE NUMBER</label>
            <input
              id="acc-phone"
              type="tel"
              value={profile.phone}
              onChange={(e) => onChange("phone", e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="acc-nationality">NATIONALITY</label>
            <select
              id="acc-nationality"
              value={profile.nationality}
              onChange={(e) => onChange("nationality", e.target.value)}
            >
              <option value="Egyptian">Egyptian</option>
              <option value="British">British</option>
              <option value="Turkish">Turkish</option>
              <option value="Emirati">Emirati</option>
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="acc-country">COUNTRY OF RESIDENCE</label>
            <select
              id="acc-country"
              value={profile.countryOfResidence}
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

      <div className={styles.panel}>
        <h2>Emergency contact</h2>
        <p className={styles.sub}>
          Optional contact details in case of urgent travel updates.
        </p>

        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label htmlFor="acc-emg-name">CONTACT NAME</label>
            <input
              id="acc-emg-name"
              placeholder="Full name"
              value={profile.emergencyContactName}
              onChange={(e) => onChange("emergencyContactName", e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="acc-emg-phone">CONTACT PHONE</label>
            <input
              id="acc-emg-phone"
              type="tel"
              placeholder="+20 100 000 0000"
              value={profile.emergencyContactPhone}
              onChange={(e) =>
                onChange("emergencyContactPhone", e.target.value)
              }
            />
          </div>
        </div>

        <div className={styles.actions}>
          <span className={styles.sub}>
            Saved locally in this prototype session.
          </span>
          <button type="submit" className={styles.saveBtn}>
            Save changes
          </button>
        </div>
      </div>
    </form>
  );
}
