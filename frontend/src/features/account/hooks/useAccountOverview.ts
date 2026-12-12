import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import {
  computeProfileCompletion,
  loadPersonalProfile,
  loadSecurityState,
  loadTravelDocuments,
} from "../services/accountService";

export function useAccountOverview() {
  const navigate = useNavigate();
  const [profile] = useState(() => loadPersonalProfile());
  const [documents] = useState(() => loadTravelDocuments());
  const [security] = useState(() => loadSecurityState());

  const completion = useMemo(
    () => computeProfileCompletion(profile, documents),
    [profile, documents]
  );

  return {
    profile,
    documents,
    security,
    completionPercent: completion.percent,
    completedSections: completion.completedSections,
    totalSections: completion.totalSections,
    onEditProfile: () => navigate(ROUTES.ACCOUNT_PERSONAL),
    onCompleteProfile: () => navigate(ROUTES.ACCOUNT_DOCUMENTS),
    onManagePersonal: () => navigate(ROUTES.ACCOUNT_PERSONAL),
    onManageDocuments: () => navigate(ROUTES.ACCOUNT_DOCUMENTS),
    onManageSecurity: () => navigate(ROUTES.ACCOUNT_SECURITY),
  };
}
