import type { AuthSession } from "../features/auth/types/auth.types";
import { clearStoredSession, getStoredSession, saveStoredSession } from "./session";

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ??
  "http://localhost:8000";

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Envelope<T> {
  isSuccess: boolean;
  statusCode: number;
  data: T;
  message: string;
  meta: Pagination | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string;

  constructor(status: number, code: string, message: string, field?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export interface ApiResult<T> {
  data: T;
  message: string;
  meta: Pagination | null;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
  idempotencyKey?: string;
  auth?: boolean;
}

let refreshInFlight: Promise<AuthSession | null> | null = null;

async function refreshSession(): Promise<AuthSession | null> {
  const current = getStoredSession();
  if (!current?.refreshToken) return null;
  // A single refresh call even when several requests fail at once.
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: current.refreshToken }),
        });
        if (!response.ok) return null;
        const envelope = (await response.json()) as Envelope<AuthSession>;
        if (!envelope.isSuccess || !envelope.data?.accessToken) return null;
        saveStoredSession(envelope.data);
        return envelope.data;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function send<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  let token = options.token ?? null;
  if (options.auth !== false && !token) {
    token = getStoredSession()?.accessToken ?? null;
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  const body =
    options.body === undefined ? undefined : JSON.stringify(options.body);

  let response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body,
  });

  if (response.status === 401 && options.auth !== false) {
    const refreshed = await refreshSession();
    if (refreshed) {
      headers.Authorization = `Bearer ${refreshed.accessToken}`;
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: options.method ?? "GET",
        headers,
        body,
      });
    }
  }

  let envelope: Envelope<T> | null = null;
  try {
    envelope = (await response.json()) as Envelope<T>;
  } catch {
    envelope = null;
  }

  if (!response.ok || !envelope?.isSuccess) {
    if (response.status === 401) clearStoredSession();
    const error = (envelope?.data as { error?: { code?: string; message?: string; field?: string } } | null)?.error;
    throw new ApiError(
      envelope?.statusCode ?? response.status,
      error?.code ?? "request_failed",
      envelope?.message ?? error?.message ?? "The request could not be completed.",
      error?.field
    );
  }

  return { data: envelope.data, message: envelope.message, meta: envelope.meta };
}

export const api = {
  get<T>(path: string, options: Omit<RequestOptions, "method" | "body"> = {}) {
    return send<T>(path, { ...options, method: "GET" });
  },
  post<T>(path: string, body?: unknown, options: Omit<RequestOptions, "method" | "body"> = {}) {
    return send<T>(path, { ...options, method: "POST", body });
  },
  patch<T>(path: string, body?: unknown, options: Omit<RequestOptions, "method" | "body"> = {}) {
    return send<T>(path, { ...options, method: "PATCH", body });
  },
  delete<T>(path: string, options: Omit<RequestOptions, "method" | "body"> = {}) {
    return send<T>(path, { ...options, method: "DELETE" });
  },
};

export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
