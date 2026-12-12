import { useState } from "react";
import { AccountLayout } from "../components/layout";
import { TravelDocumentsPanel, useTravelDocuments } from "../features/account";
import { getStoredSession, logout } from "../features/auth";

export function TravelDocumentsPage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);
  const {
    documents,
    savedMessage,
    handleAddDocument,
    handleDeleteDocument,
  } = useTravelDocuments();

  const handleLogout = () => {
    logout();
    setUser(null);
  };

  return (
    <AccountLayout
      user={user}
      onLogout={handleLogout}
      breadcrumbCurrent="Travel documents"
      title="Travel documents"
      subtitle="Manage your passports, national IDs, and visas for seamless check-ins."
    >
      <TravelDocumentsPanel
        documents={documents}
        savedMessage={savedMessage}
        onAddDocument={handleAddDocument}
        onDeleteDocument={handleDeleteDocument}
      />
    </AccountLayout>
  );
}
