import type { ReactNode } from "react";
import type { AppRoute } from "../../router/routes";
import type { User } from "../../types/user";

export interface NavLinkItem {
  label: string;
  to: AppRoute;
}

export interface NavbarProps {
  user: User | null;
  onLogout?: () => void;
}

export interface FooterProps {
  variant?: "default" | "compact";
}

export interface MainLayoutProps {
  user: User | null;
  onLogout?: () => void;
  children: ReactNode;
}

export interface BreadcrumbItem {
  label: string;
  to?: AppRoute;
}

export interface CheckoutStepItem {
  stepNumber: number;
  label: string;
  to?: AppRoute;
}

export interface CheckoutLayoutProps {
  breadcrumbs: readonly BreadcrumbItem[];
  steps: readonly CheckoutStepItem[];
  currentStep: number;
  eyebrow: string;
  title: string;
  subtitle: string;
  sidebar: ReactNode;
  children: ReactNode;
}

export interface AccountLayoutProps {
  user: User | null;
  onLogout?: () => void;
  breadcrumbCurrent: string;
  eyebrow?: string;
  title: string;
  subtitle: string;
  headerRight?: ReactNode;
  children: ReactNode;
}
