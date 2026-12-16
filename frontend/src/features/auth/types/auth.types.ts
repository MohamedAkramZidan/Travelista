import type { ReactNode } from "react";
import type { ISODateTimeString } from "../../../types/common";
import type { User } from "../../../types/user";

export const SOCIAL_PROVIDERS = ["google", "apple"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export type AuthProvider = "email" | SocialProvider;

export type AuthStatus = "idle" | "submitting" | "authenticated" | "error";

interface EmailAuthCredentials {
  email: string;
  password: string;
}

export interface LoginFormValues extends EmailAuthCredentials {
  rememberMe: boolean;
}

export interface LoginRequest extends EmailAuthCredentials {
  rememberMe: boolean;
}

export interface SignupFormValues extends EmailAuthCredentials {
  fullName: string;
  acceptedTerms: boolean;
}

export interface SignupRequest extends EmailAuthCredentials {
  full_name: string;
}

interface AuthFormErrors {
  email?: string;
  password?: string;
  form?: string;
}

export type LoginFormErrors = AuthFormErrors;

export interface SignupFormErrors extends AuthFormErrors {
  fullName?: string;
  acceptedTerms?: string;
}

export interface AuthSession {
  user: User;
  accessToken: string;
  refreshToken: string;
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

interface AuthFormProps<TValues, TErrors> {
  values: TValues;
  errors: TErrors;
  isSubmitting: boolean;
  onChange: <K extends keyof TValues>(field: K, value: TValues[K]) => void;
  onSubmit: () => void;
}

export interface LoginFormProps
  extends AuthFormProps<LoginFormValues, LoginFormErrors> {
  onForgotPassword?: () => void;
}

export type SignupFormProps = AuthFormProps<SignupFormValues, SignupFormErrors>;

export interface SignupBenefitsListProps {
  items: readonly string[];
}
