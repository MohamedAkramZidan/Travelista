import type { ReactNode } from "react";
import type { ISODateTimeString } from "../../../types/common";
import type { User } from "../../../types/user";

export const SOCIAL_PROVIDERS = ["google", "apple"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export type AuthProvider = "email" | SocialProvider;

export type AuthStatus = "idle" | "submitting" | "authenticated" | "error";

export interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface LoginFormErrors {
  email?: string;
  password?: string;
  form?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface AuthSession {
  user: User;
  accessToken: string;
  expiresAt: ISODateTimeString;
  provider: AuthProvider;
}

export interface AuthLayoutProps {
  imageSrc: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  description: string;
  visualExtra?: ReactNode;
  columnRatio?: "login" | "signup";
  children: ReactNode;
}

export interface SocialAuthButtonsProps {
  onSocialClick: (provider: SocialProvider) => void;
  disabled?: boolean;
  loadingProvider?: SocialProvider | null;
}

export interface AuthDividerProps {
  label: string;
}

export interface SecurityNoteProps {
  text?: string;
}

export interface LoginFormProps {
  values: LoginFormValues;
  errors: LoginFormErrors;
  isSubmitting: boolean;
  onChange: <K extends keyof LoginFormValues>(
    field: K,
    value: LoginFormValues[K]
  ) => void;
  onSubmit: () => void;
  onForgotPassword?: () => void;
}
