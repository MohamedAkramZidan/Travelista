import { useState } from "react";
import { AccountLayout } from "../components/layout";
import { PersonalInfoForm, usePersonalInfo } from "../features/account";
import { getStoredSession, logout } from "../features/auth";

export function PersonalInfoPage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);
  const { profile, savedMessage, handleChange, handleSave } = usePersonalInfo();

  const handleLogout = () => {
    logout();
    setUser(null);
  };

  return (
    <AccountLayout
      user={user}
      onLogout={handleLogout}
      breadcrumbCurrent="Personal information"
      title="Personal information"
      subtitle="Update your contact details, address, and emergency contact for faster bookings."
    >
      <PersonalInfoForm
        profile={profile}
        savedMessage={savedMessage}
        onChange={handleChange}
        onSave={handleSave}
      />
    </AccountLayout>
  );
}
