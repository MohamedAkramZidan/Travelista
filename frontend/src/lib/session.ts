import type { AuthSession } from "../features/auth/types/auth.types";

const SESSION_KEY = "travelista.auth.session";

// The session lives in localStorage when "remember me" was used, otherwise in
// sessionStorage. Both are checked when reading.
export function getStoredSession(): AuthSession | null {
  const raw =
    localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function saveStoredSession(
  session: AuthSession,
  rememberMe?: boolean
): void {
  const serialized = JSON.stringify(session);
  const useLocal =
    rememberMe ?? localStorage.getItem(SESSION_KEY) !== null;
  if (useLocal) {
    localStorage.setItem(SESSION_KEY, serialized);
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, serialized);
    localStorage.removeItem(SESSION_KEY);
  }
}

export function clearStoredSession(): void {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}
