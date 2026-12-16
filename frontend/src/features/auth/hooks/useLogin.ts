import { useState } from "react";
import {
  loginWithEmail,
  loginWithSocial,
  requestPasswordReset,
} from "../services/authService";
import type {
  AuthSession,
  AuthStatus,
  LoginFormErrors,
  LoginFormValues,
  SocialProvider,
} from "../types/auth.types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_VALUES: LoginFormValues = {
  email: "",
  password: "",
  rememberMe: false,
};

function validateLoginForm(values: LoginFormValues): LoginFormErrors {
  const errors: LoginFormErrors = {};

  if (!values.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (values.password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  }

  return errors;
}

export interface UseLoginOptions {
  onSuccess?: (session: AuthSession) => void;
}

export function useLogin(options?: UseLoginOptions) {
  const [values, setValues] = useState<LoginFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<LoginFormErrors>({});
  const [status, setStatus] = useState<AuthStatus>("idle");
  const [loadingProvider, setLoadingProvider] =
    useState<SocialProvider | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  function handleChange<K extends keyof LoginFormValues>(
    field: K,
    value: LoginFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field as keyof LoginFormErrors] && !prev.form) return prev;
      return {
        ...prev,
        [field]: undefined,
        form: undefined,
      };
    });
    if (infoMessage) setInfoMessage(null);
  }

  async function handleSubmit() {
    const validationErrors = validateLoginForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatus("error");
      return;
    }

    setStatus("submitting");
    setErrors({});
    setInfoMessage(null);

    try {
      const session = await loginWithEmail({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      setStatus("authenticated");
      options?.onSuccess?.(session);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to log in right now.";
      setErrors({ form: message });
      setStatus("error");
    }
  }

  async function handleSocialLogin(provider: SocialProvider) {
    setLoadingProvider(provider);
    setStatus("submitting");
    setErrors({});
    setInfoMessage(null);

    try {
      const session = await loginWithSocial(provider);
      setStatus("authenticated");
      options?.onSuccess?.(session);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to connect with provider.";
      setErrors({ form: message });
      setStatus("error");
    } finally {
      setLoadingProvider(null);
    }
  }

  async function handleForgotPassword() {
    const email = values.email.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setErrors({ email: "Enter your email address to reset the password." });
      return;
    }
    setErrors({});
    setInfoMessage(null);
    setStatus("submitting");
    try {
      const message = await requestPasswordReset(email);
      setInfoMessage(message);
      setStatus("idle");
    } catch (error) {
      setErrors({
        form:
          error instanceof Error
            ? error.message
            : "Unable to request a password reset right now.",
      });
      setStatus("error");
    }
  }

  return {
    values,
    errors,
    status,
    isSubmitting: status === "submitting",
    loadingProvider,
    infoMessage,
    handleChange,
    handleSubmit,
    handleSocialLogin,
    handleForgotPassword,
  };
}
