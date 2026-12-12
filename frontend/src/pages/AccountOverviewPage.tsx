import { useState } from "react";
import { AccountLayout } from "../components/layout";
import {
  AccountOverviewCards,
  useAccountOverview,
} from "../features/account";
import { getStoredSession, logout } from "../features/auth";

export function AccountOverviewPage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);

  const {
    profile,
    documents,
    security,
    completionPercent,
    completedSections,
    totalSections,
    onEditProfile,
    onCompleteProfile,
    onManagePersonal,
    onManageDocuments,
    onManageSecurity,
  } = useAccountOverview();

  function handleLogout() {
    logout();
    setUser(null);
  }

  return (
    <AccountLayout
      user={user}
      onLogout={handleLogout}
      breadcrumbCurrent="Account overview"
      title="Account overview"
      subtitle="Your personal details, travel preferences and account activity in one place."
      headerRight={
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "6px 10px",
            borderRadius: "999px",
            backgroundColor: "var(--color-pale-blue)",
            color: "var(--color-secondary)",
            fontSize: "9px",
            fontWeight: 800,
          }}
        >
          ✦ Account active
        </span>
      }
    >
      <AccountOverviewCards
        profile={profile}
        documents={documents}
        security={security}
        completionPercent={completionPercent}
        completedSections={completedSections}
        totalSections={totalSections}
        emailVerified={Boolean(user?.email_verified_at ?? true)}
        onEditProfile={onEditProfile}
        onCompleteProfile={onCompleteProfile}
        onManagePersonal={onManagePersonal}
        onManageDocuments={onManageDocuments}
        onManageSecurity={onManageSecurity}
      />
    </AccountLayout>
  );
}
