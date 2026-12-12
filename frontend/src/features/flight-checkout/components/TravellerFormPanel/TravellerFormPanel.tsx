import { Check } from "lucide-react";
import type {
  DocumentType,
  PassengerGender,
  TravelerDetails,
  TravellerFormPanelProps,
} from "../../types/flightCheckout.types";
import styles from "./TravellerFormPanel.module.css";

function isTravelerComplete(t: TravelerDetails): boolean {
  return Boolean(
    t.firstName.trim() &&
      t.lastName.trim() &&
      t.dateOfBirth &&
      t.gender &&
      t.nationality &&
      t.documentNumber.trim() &&
      t.expiryDate
  );
}

export function TravellerFormPanel({
  traveler,
  travelers,
  activeIndex,
  isPrimary,
  errors,
  onSelectTraveler,
  onChange,
}: TravellerFormPanelProps) {
  return (
    <div className={styles.panel}>
      <h2>Who’s travelling?</h2>
      <p className={styles.muted}>
        Enter each traveller’s details exactly as they appear on their travel
        document.
      </p>

      <div className={styles.tabs} role="tablist" aria-label="Select traveller">
        {travelers.map((item) => {
          const isActive = item.index === activeIndex;
          const complete = isTravelerComplete(item);
          const name = [item.firstName, item.lastName].filter(Boolean).join(" ").trim();

          return (
            <button
              key={item.index}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={[styles.tabBtn, isActive ? styles.tabActive : ""]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelectTraveler(item.index)}
            >
              <span>
                Traveller {item.index + 1}
                {name ? ` · ${name}` : ""}
              </span>
              {complete ? (
                <span className={styles.tabDone} aria-label="Completed">
                  <Check size={12} strokeWidth={2.8} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className={styles.banner}>
        <div>
          <strong>Traveller {traveler.index + 1} · Adult</strong>
          <p>
            {isPrimary ? "Lead traveller" : "Additional traveller"} · Required
            fields are marked *
          </p>
        </div>
        {isPrimary ? <span className={styles.pill}>Primary</span> : null}
      </div>

      <div className={styles.fieldGrid}>
        <div
          className={[
            styles.field,
            errors.firstName ? styles.fieldError : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor={`firstName-${traveler.index}`}>
            FIRST / GIVEN NAME *
          </label>
          <input
            id={`firstName-${traveler.index}`}
            placeholder="As shown on passport"
            value={traveler.firstName}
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
          <label htmlFor={`lastName-${traveler.index}`}>
            LAST / FAMILY NAME *
          </label>
          <input
            id={`lastName-${traveler.index}`}
            placeholder="As shown on passport"
            value={traveler.lastName}
            onChange={(e) => onChange("lastName", e.target.value)}
          />
          {errors.lastName ? (
            <span className={styles.errorText}>{errors.lastName}</span>
          ) : null}
        </div>

        <div
          className={[
            styles.field,
            errors.dateOfBirth ? styles.fieldError : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor={`dob-${traveler.index}`}>DATE OF BIRTH *</label>
          <input
            id={`dob-${traveler.index}`}
            type="date"
            value={traveler.dateOfBirth}
            onChange={(e) => onChange("dateOfBirth", e.target.value)}
          />
          {errors.dateOfBirth ? (
            <span className={styles.errorText}>{errors.dateOfBirth}</span>
          ) : null}
        </div>

        <div
          className={[styles.field, errors.gender ? styles.fieldError : ""]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor={`gender-${traveler.index}`}>GENDER *</label>
          <select
            id={`gender-${traveler.index}`}
            value={traveler.gender}
            onChange={(e) =>
              onChange("gender", e.target.value as PassengerGender)
            }
          >
            <option value="">Select</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other / Unspecified">Other / Unspecified</option>
          </select>
          {errors.gender ? (
            <span className={styles.errorText}>{errors.gender}</span>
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
          <label htmlFor={`nationality-${traveler.index}`}>NATIONALITY *</label>
          <select
            id={`nationality-${traveler.index}`}
            value={traveler.nationality}
            onChange={(e) => onChange("nationality", e.target.value)}
          >
            <option value="">Select nationality</option>
            <option value="EG">Egyptian</option>
            <option value="TR">Turkish</option>
            <option value="GB">British</option>
            <option value="AE">Emirati</option>
            <option value="FR">French</option>
          </select>
          {errors.nationality ? (
            <span className={styles.errorText}>{errors.nationality}</span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor={`docType-${traveler.index}`}>DOCUMENT TYPE *</label>
          <select
            id={`docType-${traveler.index}`}
            value={traveler.documentType}
            onChange={(e) =>
              onChange("documentType", e.target.value as DocumentType)
            }
          >
            <option value="Passport">Passport</option>
            <option value="National ID">National ID (where accepted)</option>
          </select>
        </div>

        <div
          className={[
            styles.field,
            errors.documentNumber ? styles.fieldError : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor={`docNum-${traveler.index}`}>
            PASSPORT / ID NUMBER *
          </label>
          <input
            id={`docNum-${traveler.index}`}
            placeholder="Document number"
            value={traveler.documentNumber}
            onChange={(e) => onChange("documentNumber", e.target.value)}
          />
          {errors.documentNumber ? (
            <span className={styles.errorText}>{errors.documentNumber}</span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor={`issuingCountry-${traveler.index}`}>
            ISSUING COUNTRY *
          </label>
          <select
            id={`issuingCountry-${traveler.index}`}
            value={traveler.issuingCountry}
            onChange={(e) => onChange("issuingCountry", e.target.value)}
          >
            <option value="Egypt">Egypt</option>
            <option value="Türkiye">Türkiye</option>
            <option value="United Kingdom">United Kingdom</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div
          className={[
            styles.field,
            errors.expiryDate ? styles.fieldError : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <label htmlFor={`expiry-${traveler.index}`}>EXPIRY DATE *</label>
          <input
            id={`expiry-${traveler.index}`}
            type="date"
            value={traveler.expiryDate}
            onChange={(e) => onChange("expiryDate", e.target.value)}
          />
          {errors.expiryDate ? (
            <span className={styles.errorText}>{errors.expiryDate}</span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor={`issued-${traveler.index}`}>
            DOCUMENT ISSUED DATE
          </label>
          <input
            id={`issued-${traveler.index}`}
            type="date"
            value={traveler.issuedDate}
            onChange={(e) => onChange("issuedDate", e.target.value)}
          />
        </div>
      </div>

      <div className={styles.note}>
        Some destinations require passport details and a minimum validity
        period. National ID is accepted only on eligible routes. The required
        document type depends on airline and destination rules.
      </div>
    </div>
  );
}
