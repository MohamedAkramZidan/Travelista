import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import {
  computeProfileCompletion,
  loadPersonalProfile,
  loadSecurityState,
  loadTravelDocuments,
} from "../services/accountService";
import type {
  AccountSecurityState,
  PersonalProfile,
  TravelDocument,
} from "../types/account.types";

const EMPTY_PROFILE: PersonalProfile = {
  fullName: "",
  email: "",
  dateOfBirth: "",
  phone: "",
  nationality: "",
  countryOfResidence: "",
  city: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
};

const EMPTY_SECURITY: AccountSecurityState = {
  passwordUpdatedLabel: "Managed by Keycloak",
  twoFactorEnabled: false,
  activeSessions: [],
};

export function useAccountOverview() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PersonalProfile>(EMPTY_PROFILE);
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [security, setSecurity] = useState<AccountSecurityState>(EMPTY_SECURITY);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadPersonalProfile(),
      loadTravelDocuments(),
      loadSecurityState(),
    ])
      .then(([loadedProfile, loadedDocuments, loadedSecurity]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setDocuments(loadedDocuments);
        setSecurity(loadedSecurity);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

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
