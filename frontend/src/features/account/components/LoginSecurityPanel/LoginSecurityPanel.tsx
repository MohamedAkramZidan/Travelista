import { useState, type FormEvent } from "react";
import type { LoginSecurityPanelProps } from "../../types/account.types";
import styles from "../AccountForms.module.css";

export function LoginSecurityPanel({
  security,
  savedMessage,
  onUpdatePassword,
  onToggleTwoFactor,
  onRevokeSession,
}: LoginSecurityPanelProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword || newPassword.length < 6) return;
    onUpdatePassword(currentPassword, newPassword);
    setCurrentPassword("");
    setNewPassword("");
  }

  return (
    <>
      {savedMessage ? (
        <div className={styles.savedBanner} role="status">
          {savedMessage}
        </div>
      ) : null}

      <form className={styles.panel} onSubmit={handlePasswordSubmit}>
        <h2>Change password</h2>
        <p className={styles.sub}>
          {security.passwordUpdatedLabel} · Use at least 6 characters.
        </p>

        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label htmlFor="sec-current">CURRENT PASSWORD</label>
            <input
              id="sec-current"
              type="password"
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="sec-new">NEW PASSWORD</label>
            <input
              id="sec-new"
              type="password"
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>
        </div>

        <div className={styles.actions}>
          <span className={styles.sub} />
          <button type="submit" className={styles.saveBtn}>
            Update password
          </button>
        </div>
      </form>

      <div className={styles.panel}>
        <div className={styles.row}>
          <div>
            <strong>Two-factor authentication</strong>
            <p>
              {security.twoFactorEnabled
                ? "Enabled · Extra verification is active on sign-in."
                : "Add an extra layer of protection to your Travelista account."}
            </p>
          </div>
          <button
            type="button"
            className={
              security.twoFactorEnabled ? styles.outlineBtn : styles.saveBtn
            }
            onClick={onToggleTwoFactor}
          >
            {security.twoFactorEnabled ? "Disable 2FA" : "Enable 2FA"}
          </button>
        </div>
      </div>

      <div className={styles.panel}>
        <h2>Active sessions</h2>
        <p className={styles.sub}>
          Devices currently signed in to your Travelista account.
        </p>

        {security.activeSessions.map((session) => (
          <div key={session.id} className={styles.row}>
            <div>
              <strong>
                {session.deviceName}
                {session.isCurrent ? (
                  <span className={styles.pill}>Current device</span>
                ) : null}
              </strong>
              <p>
                {session.location} · {session.lastActive}
              </p>
            </div>
            {!session.isCurrent ? (
              <button
                type="button"
                className={styles.outlineBtn}
                onClick={() => onRevokeSession(session.id)}
              >
                Sign out
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </>
  );
}
