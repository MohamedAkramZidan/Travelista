import { getStoredSession } from "../../auth";
import type {
  AccountSecurityState,
  PersonalProfile,
  TravelDocument,
} from "../types/account.types";

const PROFILE_STORAGE_KEY = "travelista.account.profile";
const DOCUMENTS_STORAGE_KEY = "travelista.account.documents";
const SECURITY_STORAGE_KEY = "travelista.account.security";

export function loadPersonalProfile(): PersonalProfile {
  const sessionUser = getStoredSession()?.user;
  const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as PersonalProfile;
    } catch {
      // fall through to default
    }
  }

  return {
    fullName: sessionUser?.full_name ?? "Ahmed Abdellatif",
    email: sessionUser?.email ?? "",
    dateOfBirth: "",
    phone: "+20 100 000 0021",
    nationality: "Egyptian",
    countryOfResidence: "Egypt",
    city: "Alexandria",
    emergencyContactName: "",
    emergencyContactPhone: "",
  };
}

export function savePersonalProfile(profile: PersonalProfile): void {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export function loadTravelDocuments(): TravelDocument[] {
  const raw = localStorage.getItem(DOCUMENTS_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as TravelDocument[];
    } catch {
      return [];
    }
  }
  return [];
}

export function saveTravelDocuments(docs: readonly TravelDocument[]): void {
  localStorage.setItem(DOCUMENTS_STORAGE_KEY, JSON.stringify(docs));
}

export function loadSecurityState(): AccountSecurityState {
  const raw = localStorage.getItem(SECURITY_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as AccountSecurityState;
    } catch {
      // fall through
    }
  }

  return {
    passwordUpdatedLabel: "Last updated recently",
    twoFactorEnabled: false,
    activeSessions: [
      {
        id: "sess-1",
        deviceName: "Linux · Chrome Browser",
        location: "Alexandria, Egypt",
        lastActive: "Active now",
        isCurrent: true,
      },
    ],
  };
}

export function saveSecurityState(state: AccountSecurityState): void {
  localStorage.setItem(SECURITY_STORAGE_KEY, JSON.stringify(state));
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
