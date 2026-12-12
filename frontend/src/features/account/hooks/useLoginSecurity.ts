import { useState } from "react";
import { loadSecurityState, saveSecurityState } from "../services/accountService";
import type { AccountSecurityState } from "../types/account.types";

export function useLoginSecurity() {
  const [security, setSecurity] = useState<AccountSecurityState>(() => loadSecurityState());
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const handleUpdatePassword = () => {
    const nextState: AccountSecurityState = {
      ...security,
      passwordUpdatedLabel: "Just now",
    };
    setSecurity(nextState);
    saveSecurityState(nextState);
    setSavedMessage("Password updated successfully.");
  };

  const handleToggleTwoFactor = () => {
    const nextState: AccountSecurityState = {
      ...security,
      twoFactorEnabled: !security.twoFactorEnabled,
    };
    setSecurity(nextState);
    saveSecurityState(nextState);
    setSavedMessage(
      nextState.twoFactorEnabled
        ? "Two-factor authentication enabled."
        : "Two-factor authentication disabled.",
    );
  };

  const handleRevokeSession = (id: string) => {
    const nextState: AccountSecurityState = {
      ...security,
      activeSessions: security.activeSessions.filter((session) => session.id !== id),
    };
    setSecurity(nextState);
    saveSecurityState(nextState);
    setSavedMessage("Session revoked.");
  };

  return {
    security,
    savedMessage,
    handleUpdatePassword,
    handleToggleTwoFactor,
    handleRevokeSession,
  };
}
