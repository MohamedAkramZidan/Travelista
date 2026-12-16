import { api } from "../../../lib/http";
import type {
  AccountSecurityState,
  ActiveSessionItem,
  PersonalProfile,
  TravelDocument,
} from "../types/account.types";

interface BackendUser {
  id: string;
  full_name: string;
  email: string;
  emailVerified: boolean;
  phone?: string;
  dateOfBirth?: string;
  nationality?: string;
  countryOfResidence?: string;
  city?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

interface BackendDocument {
  id: string;
  documentType: "Passport" | "National ID";
  documentNumber: string;
  issuingCountry: string;
  issueDate: string;
  expiryDate: string;
  isPrimary: boolean;
}

function toProfile(user: BackendUser): PersonalProfile {
  return {
    fullName: user.full_name,
    email: user.email,
    dateOfBirth: user.dateOfBirth ?? "",
    phone: user.phone ?? "",
    nationality: user.nationality ?? "",
    countryOfResidence: user.countryOfResidence ?? "",
    city: user.city ?? "",
    emergencyContactName: user.emergencyContactName ?? "",
    emergencyContactPhone: user.emergencyContactPhone ?? "",
  };
}

export async function loadPersonalProfile(): Promise<PersonalProfile> {
  const result = await api.get<BackendUser>("/api/v1/me");
  return toProfile(result.data);
}

export async function savePersonalProfile(
  profile: PersonalProfile
): Promise<void> {
  await api.patch<BackendUser>("/api/v1/me", {
    fullName: profile.fullName,
    phone: profile.phone,
    dateOfBirth: profile.dateOfBirth || undefined,
    nationality: profile.nationality,
    countryOfResidence: profile.countryOfResidence,
    city: profile.city,
    emergencyContactName: profile.emergencyContactName,
    emergencyContactPhone: profile.emergencyContactPhone,
  });
}

export async function loadTravelDocuments(): Promise<TravelDocument[]> {
  const result = await api.get<BackendDocument[]>("/api/v1/me/documents");
  return result.data.map((doc) => ({
    id: doc.id,
    documentType: doc.documentType,
    documentNumber: doc.documentNumber,
    issuingCountry: doc.issuingCountry,
    issueDate: doc.issueDate,
    expiryDate: doc.expiryDate,
    isPrimary: doc.isPrimary,
  }));
}

export async function addTravelDocument(
  doc: Omit<TravelDocument, "id" | "isPrimary">
): Promise<void> {
  await api.post<BackendDocument>("/api/v1/me/documents", {
    documentType: doc.documentType,
    documentNumber: doc.documentNumber,
    issuingCountry: doc.issuingCountry,
    issueDate: doc.issueDate,
    expiryDate: doc.expiryDate,
    isPrimary: false,
  });
}

export async function deleteTravelDocument(id: string): Promise<void> {
  await api.delete<null>(`/api/v1/me/documents/${id}`);
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<string> {
  const result = await api.post<null>("/api/v1/auth/change-password", {
    current_password: currentPassword,
    new_password: newPassword,
  });
  return result.message;
}

interface BackendSession {
  id: string;
  deviceName: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

export async function loadSecurityState(): Promise<AccountSecurityState> {
  let sessions: ActiveSessionItem[] = [];
  try {
    const result = await api.get<BackendSession[]>("/api/v1/me/sessions");
    sessions = result.data.map((session) => ({
      id: session.id,
      deviceName: session.deviceName,
      location: session.location,
      lastActive: session.lastActive,
      isCurrent: session.isCurrent,
    }));
  } catch {
    sessions = [];
  }
  return {
    passwordUpdatedLabel: "Managed by Keycloak",
    twoFactorEnabled: false,
    activeSessions: sessions,
  };
}

export function computeProfileCompletion(
  profile: PersonalProfile,
  documents: readonly TravelDocument[]
): { completedSections: number; totalSections: number; percent: number } {
  const sections = [
    Boolean(profile.fullName.trim() && profile.phone.trim()),
    Boolean(profile.nationality.trim() && profile.countryOfResidence.trim()),
    Boolean(profile.email.trim() || profile.dateOfBirth.trim()),
    documents.length > 0,
  ];
  const completedSections = sections.filter(Boolean).length;
  const totalSections = sections.length;
  const percent = Math.round((completedSections / totalSections) * 100);
  return { completedSections, totalSections, percent };
}
