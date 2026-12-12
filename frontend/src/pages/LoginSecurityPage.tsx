import { useState } from "react";
import { AccountLayout } from "../components/layout";
import { LoginSecurityPanel, useLoginSecurity } from "../features/account";
import { getStoredSession, logout } from "../features/auth";

export function LoginSecurityPage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);
  const {
    security,
    savedMessage,
    handleUpdatePassword,
    handleToggleTwoFactor,
    handleRevokeSession,
  } = useLoginSecurity();

  const handleLogout = () => {
    logout();
    setUser(null);
  };

  return (
    <AccountLayout
      user={user}
      onLogout={handleLogout}
      breadcrumbCurrent="Login & security"
      title="Login & security"
      subtitle="Protect your account with a strong password, two-factor authentication, and session controls."
    >
      <LoginSecurityPanel
        security={security}
        savedMessage={savedMessage}
        onUpdatePassword={handleUpdatePassword}
        onToggleTwoFactor={handleToggleTwoFactor}
        onRevokeSession={handleRevokeSession}
      />
    </AccountLayout>
  );
}
