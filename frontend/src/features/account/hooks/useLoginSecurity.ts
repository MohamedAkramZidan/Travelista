import { useEffect, useState } from "react";
import { changePassword, loadSecurityState } from "../services/accountService";
import type { AccountSecurityState } from "../types/account.types";

const INITIAL_STATE: AccountSecurityState = {
  passwordUpdatedLabel: "Managed by Keycloak",
  twoFactorEnabled: false,
  activeSessions: [],
};

export function useLoginSecurity() {
  const [security, setSecurity] = useState<AccountSecurityState>(INITIAL_STATE);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadSecurityState()
      .then((state) => {
        if (active) setSecurity(state);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleUpdatePassword = async (
    currentPassword: string,
    newPassword: string
  ) => {
    setSavedMessage(null);
    setErrorMessage(null);
    try {
      const message = await changePassword(currentPassword, newPassword);
      setSecurity((prev) => ({
        ...prev,
        passwordUpdatedLabel: `Updated ${new Date().toLocaleDateString("en-GB")}`,
        activeSessions: prev.activeSessions,
      }));
      setSavedMessage(message);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not update the password."
      );
    }
  };

  // Two-factor authentication is not exposed by the current Keycloak setup.
  const handleToggleTwoFactor = () => {
    setErrorMessage(
      "Two-factor authentication is not enabled on this deployment yet."
    );
  };

  const handleRevokeSession = (id: string) => {
    setSecurity((prev) => ({
      ...prev,
      activeSessions: prev.activeSessions.filter((session) => session.id !== id),
    }));
    setSavedMessage(
      "Sessions are managed by Keycloak; sign out and back in to replace the current one."
    );
  };

  return {
    security,
    savedMessage,
    errorMessage,
    handleUpdatePassword,
    handleToggleTwoFactor,
    handleRevokeSession,
  };
}
