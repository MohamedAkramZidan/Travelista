import { ApiError, api } from "../../../lib/http";
import {
  clearStoredSession,
  getStoredSession as getStoredSessionImpl,
  saveStoredSession,
} from "../../../lib/session";
import type {
  AuthSession,
  LoginRequest,
  SignupRequest,
  SocialProvider,
} from "../types/auth.types";

interface BackendSession {
  user: AuthSession["user"];
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  provider: string;
}

function toSession(payload: BackendSession): AuthSession {
  return {
    user: payload.user,
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    expiresAt: payload.expiresAt,
    provider: "email",
  };
}

export async function loginWithEmail(request: LoginRequest): Promise<AuthSession> {
  const result = await api.post<BackendSession>(
    "/api/v1/auth/login",
    {
      email: request.email.trim(),
      password: request.password,
      rememberMe: request.rememberMe,
    },
    { auth: false }
  );
  const session = toSession(result.data);
  saveStoredSession(session, request.rememberMe);
  return session;
}

export async function signupWithEmail(request: SignupRequest): Promise<AuthSession> {
  const result = await api.post<BackendSession>(
    "/api/v1/auth/register",
    {
      email: request.email.trim(),
      password: request.password,
      full_name: request.full_name,
    },
    { auth: false }
  );
  const session = toSession(result.data);
  saveStoredSession(session, true);
  return session;
}

// Social sign-in needs identity brokering configured in Keycloak; the backend
// does not accept it yet, so no fake session is created.
export async function loginWithSocial(provider: SocialProvider): Promise<AuthSession> {
  throw new ApiError(
    501,
    "social_not_configured",
    `${provider === "google" ? "Google" : "Apple"} sign-in is not configured on this deployment. Use your email and password.`
  );
}

export async function requestPasswordReset(email: string): Promise<string> {
  const result = await api.post<null>(
    "/api/v1/auth/reset-password",
    { email: email.trim() },
    { auth: false }
  );
  return result.message;
}

export function getStoredSession(): AuthSession | null {
  return getStoredSessionImpl();
}

export function logout(): void {
  const session = getStoredSessionImpl();
  if (session?.refreshToken) {
    void api
      .post<null>("/api/v1/auth/logout", { refresh_token: session.refreshToken })
      .catch(() => undefined);
  }
  clearStoredSession();
}

export { ApiError };
