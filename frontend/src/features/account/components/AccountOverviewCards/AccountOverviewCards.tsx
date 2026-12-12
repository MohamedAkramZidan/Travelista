import { FileText } from "lucide-react";
import type { AccountOverviewCardsProps } from "../../types/account.types";
import styles from "./AccountOverviewCards.module.css";

function getInitials(fullName: string): string {
  return fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return "Not added";
  const tail = trimmed.slice(-2);
  return `+20 ••• ••• ••${tail}`;
}

export function AccountOverviewCards({
  profile,
  documents,
  security,
  completionPercent,
  completedSections,
  totalSections,
  emailVerified,
  onEditProfile,
  onCompleteProfile,
  onManagePersonal,
  onManageDocuments,
  onManageSecurity,
}: AccountOverviewCardsProps) {
  const primaryDoc = documents[0];

  return (
    <>
      <div className={styles.panel}>
        <div className={styles.row}>
          <div className={styles.profileHead}>
            <div className={styles.avatar}>{getInitials(profile.fullName)}</div>
            <div>
              <h2 className={styles.profileName}>{profile.fullName}</h2>
              <div className={styles.sub}>
                {profile.email || "Email address not added"} · Member since
                December 2026
              </div>
              <div style={{ marginTop: "9px" }}>
                <span className={styles.tag}>
                  {emailVerified ? "✓ Email verified" : "Verification pending"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className={`${styles.btn} ${styles.btnLight}`}
            onClick={onEditProfile}
          >
            Edit profile ↗
          </button>
        </div>

        <div className={styles.divider} />

        <div className={styles.row}>
          <div>
            <div className={styles.progressTitle}>Profile completion</div>
            <div className={styles.sub}>
              Add a few details to make future bookings faster.
            </div>
          </div>
          <strong className={styles.progressPercent}>
            {completionPercent}%
          </strong>
        </div>

        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${completionPercent}%` }}
          />
        </div>

        <div className={styles.row} style={{ marginTop: "10px" }}>
          <small className={styles.mutedSmall}>
            {completedSections} of {totalSections} profile sections completed
          </small>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnOutline}`}
            onClick={onCompleteProfile}
          >
            Complete profile
          </button>
        </div>
      </div>

      <div className={styles.twoCol}>
        <div className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>Personal information</h2>
              <div className={styles.sub}>Your identity and contact details</div>
            </div>
            <span className={`${styles.tag} ${styles.tagBlue}`}>PROFILE</span>
          </div>

          <div className={styles.infoName}>{profile.fullName}</div>
          <div className={styles.sub}>
            Date of birth · {profile.dateOfBirth || "Not added"}
          </div>

          <div className={styles.divider} />

          <div className={styles.row}>
            <span className={styles.detailLabel}>Phone number</span>
            <b className={styles.detailValue}>{maskPhone(profile.phone)}</b>
          </div>

          <div className={styles.row} style={{ marginTop: "12px" }}>
            <span className={styles.detailLabel}>Nationality</span>
            <b className={styles.detailValue}>
              {profile.nationality || "Not added"}
            </b>
          </div>

          <div style={{ marginTop: "17px" }}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnLight}`}
              onClick={onManagePersonal}
            >
              Manage details →
            </button>
          </div>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>Travel documents</h2>
              <div className={styles.sub}>Documents for faster checkouts</div>
            </div>
            <span
              className={`${styles.tag} ${
                primaryDoc ? "" : styles.tagOrange
              }`}
            >
              {primaryDoc ? `${documents.length} SAVED` : "1 ACTION"}
            </span>
          </div>

          <div className={styles.docRow}>
            <div className={styles.docIcon} aria-hidden="true">
              <FileText size={19} strokeWidth={1.8} />
            </div>
            <div>
              <div className={styles.infoName}>
                {primaryDoc
                  ? `${primaryDoc.documentType} · ${primaryDoc.issuingCountry}`
                  : "Passport details"}
              </div>
              <div className={styles.sub}>
                {primaryDoc
                  ? `Ending in ${primaryDoc.documentNumber.slice(-4)} · Exp ${primaryDoc.expiryDate}`
                  : "No document saved yet"}
              </div>
            </div>
          </div>

          <div className={styles.divider} />

          <div className={styles.sub}>
            Add your travel document securely. Details are only shown when
            needed for a booking.
          </div>

          <div style={{ marginTop: "17px" }}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnLight}`}
              onClick={onManageDocuments}
            >
              {primaryDoc ? "Manage documents →" : "Add a document →"}
            </button>
          </div>
        </div>
      </div>

      <div className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h2>Account security</h2>
            <div className={styles.sub}>
              A quick look at your sign-in protection
            </div>
          </div>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnOutline}`}
            onClick={onManageSecurity}
          >
            Security settings →
          </button>
        </div>

        <div className={styles.securityGrid}>
          <div className={styles.securityCard}>
            <span className={styles.tag}>✓ Protected</span>
            <div className={styles.securityCardTitle}>Password</div>
            <div className={styles.sub}>{security.passwordUpdatedLabel}</div>
          </div>

          <div className={styles.securityCard}>
            <span
              className={`${styles.tag} ${
                security.twoFactorEnabled ? "" : styles.tagOrange
              }`}
            >
              {security.twoFactorEnabled ? "✓ Enabled" : "Not enabled"}
            </span>
            <div className={styles.securityCardTitle}>Two-factor auth</div>
            <div className={styles.sub}>
              {security.twoFactorEnabled
                ? "Authenticator app active"
                : "Add another layer"}
            </div>
          </div>

          <div className={styles.securityCard}>
            <span className={`${styles.tag} ${styles.tagBlue}`}>
              {security.activeSessions.length} device
              {security.activeSessions.length === 1 ? "" : "s"}
            </span>
            <div className={styles.securityCardTitle}>Active sessions</div>
            <div className={styles.sub}>Review signed-in devices</div>
          </div>
        </div>
      </div>
    </>
  );
}
