import { useState } from "react";
import { loginWithSocial, signupWithEmail } from "../services/authService";
import type {
  AuthSession,
  AuthStatus,
  SignupFormErrors,
  SignupFormValues,
  SocialProvider,
} from "../types/auth.types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_VALUES: SignupFormValues = {
  fullName: "",
  email: "",
  password: "",
  acceptedTerms: false,
};

function validateSignupForm(values: SignupFormValues): SignupFormErrors {
  const errors: SignupFormErrors = {};

  if (!values.fullName.trim()) {
    errors.fullName = "Full name is required.";
  } else if (values.fullName.trim().length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  }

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

  if (!values.acceptedTerms) {
    errors.acceptedTerms =
      "Please agree to the Terms of Service and Privacy Policy.";
  }

  return errors;
}

export interface UseSignupOptions {
  onSuccess?: (session: AuthSession) => void;
}

export function useSignup(options?: UseSignupOptions) {
  const [values, setValues] = useState<SignupFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<SignupFormErrors>({});
  const [status, setStatus] = useState<AuthStatus>("idle");
  const [loadingProvider, setLoadingProvider] =
    useState<SocialProvider | null>(null);

  function handleChange<K extends keyof SignupFormValues>(
    field: K,
    value: SignupFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field as keyof SignupFormErrors] && !prev.form) return prev;
      return {
        ...prev,
        [field]: undefined,
        form: undefined,
      };
    });
  }

  async function handleSubmit() {
    const validationErrors = validateSignupForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatus("error");
      return;
    }

    setStatus("submitting");
    setErrors({});

    try {
      const session = await signupWithEmail({
        full_name: values.fullName,
        email: values.email,
        password: values.password,
      });
      setStatus("authenticated");
      options?.onSuccess?.(session);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to create account right now.";
      setErrors({ form: message });
      setStatus("error");
    }
  }

  async function handleSocialSignup(provider: SocialProvider) {
    setLoadingProvider(provider);
    setStatus("submitting");
    setErrors({});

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

  return {
    values,
    errors,
    status,
    isSubmitting: status === "submitting",
    loadingProvider,
    handleChange,
    handleSubmit,
    handleSocialSignup,
  };
}
