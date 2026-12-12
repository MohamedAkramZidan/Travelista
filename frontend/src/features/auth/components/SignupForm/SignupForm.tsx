import type { FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Button, FormField, PasswordField } from "../../../../components/ui";
import type { SignupFormProps } from "../../types/auth.types";
import styles from "./SignupForm.module.css";

export function SignupForm({
  values,
  errors,
  isSubmitting,
  onChange,
  onSubmit,
}: SignupFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {errors.form ? (
        <div className={styles.formError} role="alert">
          {errors.form}
        </div>
      ) : null}

      <FormField
        id="fullName"
        label="Full name"
        type="text"
        placeholder="Enter your full name"
        autoComplete="name"
        value={values.fullName}
        error={errors.fullName}
        onChange={(event) => onChange("fullName", event.target.value)}
        containerClassName={styles.fieldRow}
      />

      <FormField
        id="email"
        label="Email address"
        type="email"
        placeholder="you@example.com"
        autoComplete="email"
        value={values.email}
        error={errors.email}
        onChange={(event) => onChange("email", event.target.value)}
        containerClassName={styles.fieldRow}
      />

      <PasswordField
        id="password"
        label="Password"
        placeholder="Create a password"
        autoComplete="new-password"
        value={values.password}
        error={errors.password}
        onChange={(event) => onChange("password", event.target.value)}
        containerClassName={styles.fieldRow}
      />

      <div className={styles.termsWrap}>
        <label className={styles.termsCheck}>
          <input
            type="checkbox"
            checked={values.acceptedTerms}
            onChange={(event) =>
              onChange("acceptedTerms", event.target.checked)
            }
          />
          <span>
            I agree to Travelista’s{" "}
            <a href="#terms" onClick={(e) => e.preventDefault()}>
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="#privacy" onClick={(e) => e.preventDefault()}>
              Privacy Policy
            </a>
            .
          </span>
        </label>
        {errors.acceptedTerms ? (
          <span className={styles.termsError} role="alert">
            {errors.acceptedTerms}
          </span>
        ) : null}
      </div>

      <Button
        type="submit"
        variant="accent"
        fullWidth
        isLoading={isSubmitting}
        className={styles.submitBtn}
        trailingIcon={<ArrowRight size={14} strokeWidth={2.2} />}
      >
        {isSubmitting ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
