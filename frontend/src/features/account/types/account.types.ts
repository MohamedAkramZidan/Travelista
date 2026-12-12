import type { ISODateString, UUID } from "../../../types/common";

export interface PersonalProfile {
  fullName: string;
  email: string;
  dateOfBirth: ISODateString;
  phone: string;
  nationality: string;
  countryOfResidence: string;
  city: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface TravelDocument {
  id: UUID;
  documentType: "Passport" | "National ID";
  documentNumber: string;
  issuingCountry: string;
  issueDate: ISODateString;
  expiryDate: ISODateString;
  isPrimary: boolean;
}

export interface ActiveSessionItem {
  id: string;
  deviceName: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

export interface AccountSecurityState {
  passwordUpdatedLabel: string;
  twoFactorEnabled: boolean;
  activeSessions: readonly ActiveSessionItem[];
}

export interface AccountOverviewCardsProps {
  profile: PersonalProfile;
  documents: readonly TravelDocument[];
  security: AccountSecurityState;
  completionPercent: number;
  completedSections: number;
  totalSections: number;
  emailVerified: boolean;
  onEditProfile: () => void;
  onCompleteProfile: () => void;
  onManagePersonal: () => void;
  onManageDocuments: () => void;
  onManageSecurity: () => void;
}

export interface PersonalInfoFormProps {
  profile: PersonalProfile;
  savedMessage: string | null;
  onChange: <K extends keyof PersonalProfile>(
    field: K,
    value: PersonalProfile[K]
  ) => void;
  onSave: () => void;
}

export interface TravelDocumentsPanelProps {
  documents: readonly TravelDocument[];
  savedMessage: string | null;
  onAddDocument: (doc: Omit<TravelDocument, "id" | "isPrimary">) => void;
  onDeleteDocument: (id: UUID) => void;
}

export interface LoginSecurityPanelProps {
  security: AccountSecurityState;
  savedMessage: string | null;
  onUpdatePassword: (currentPassword: string, newPassword: string) => void;
  onToggleTwoFactor: () => void;
  onRevokeSession: (sessionId: string) => void;
}
