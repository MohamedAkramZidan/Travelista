import type {
  AuthProvider,
  AuthSession,
  LoginRequest,
  SignupRequest,
  SocialProvider,
} from "../types/auth.types";

const SESSION_STORAGE_KEY = "travelista.auth.session";

function createMockSession(
  email: string,
  fullName: string,
  provider: AuthProvider
): AuthSession {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  return {
    user: {
      id: "00000000-0000-4000-8000-000000000001",
      full_name: fullName,
      email: email.trim().toLowerCase(),
      email_verified_at: now.toISOString(),
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
    accessToken: `mock-token-${Date.now()}`,
    expiresAt: expiresAt.toISOString(),
    provider,
  };
}

function persistSession(session: AuthSession, rememberMe: boolean): void {
  const serialized = JSON.stringify(session);
  if (rememberMe) {
    localStorage.setItem(SESSION_STORAGE_KEY, serialized);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } else {
    sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

function deriveNameFromEmail(email: string): string {
  const localPart = email.split("@")[0]?.trim();
  if (!localPart) return "Traveler";
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function loginWithEmail(
  request: LoginRequest
): Promise<AuthSession> {
  await delay(450);

  const normalizedEmail = request.email.trim().toLowerCase();
  if (!normalizedEmail || !request.password) {
    throw new Error("Please enter both your email address and password.");
  }

  const session = createMockSession(
    normalizedEmail,
    deriveNameFromEmail(normalizedEmail),
    "email"
  );
  persistSession(session, request.rememberMe);
  return session;
}

export async function signupWithEmail(
  request: SignupRequest
): Promise<AuthSession> {
  await delay(450);

  const normalizedEmail = request.email.trim().toLowerCase();
  const normalizedName = request.full_name.trim();
  if (!normalizedName || !normalizedEmail || !request.password) {
    throw new Error("Please complete all required fields to sign up.");
  }

  const session = createMockSession(normalizedEmail, normalizedName, "email");
  persistSession(session, true);
  return session;
}

export async function loginWithSocial(
  provider: SocialProvider
): Promise<AuthSession> {
  await delay(450);

  const label = provider === "google" ? "Google Traveler" : "Apple Traveler";
  const email =
    provider === "google" ? "traveler@gmail.com" : "traveler@icloud.com";

  const session = createMockSession(email, label, provider);
  persistSession(session, true);
  return session;
}

export function getStoredSession(): AuthSession | null {
  const raw =
    localStorage.getItem(SESSION_STORAGE_KEY) ??
    sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function logout(): void {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}
