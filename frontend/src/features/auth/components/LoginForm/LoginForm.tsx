import type { FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Button, FormField, PasswordField } from "../../../../components/ui";
import type { LoginFormProps } from "../../types/auth.types";
import styles from "./LoginForm.module.css";

export function LoginForm({
  values,
  errors,
  isSubmitting,
  onChange,
  onSubmit,
  onForgotPassword,
}: LoginFormProps) {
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
        placeholder="Enter your password"
        autoComplete="current-password"
        value={values.password}
        error={errors.password}
        onChange={(event) => onChange("password", event.target.value)}
        containerClassName={styles.fieldRow}
      />

      <div className={styles.options}>
        <label className={styles.remember}>
          <input
            type="checkbox"
            checked={values.rememberMe}
            onChange={(event) => onChange("rememberMe", event.target.checked)}
          />
          <span>Remember me</span>
        </label>

        <button
          type="button"
          className={styles.forgotBtn}
          onClick={onForgotPassword}
        >
          Forgot password?
        </button>
      </div>

      <Button
        type="submit"
        variant="accent"
        fullWidth
        isLoading={isSubmitting}
        className={styles.submitBtn}
        trailingIcon={<ArrowRight size={14} strokeWidth={2.2} />}
      >
        {isSubmitting ? "Logging in..." : "Log in to Travelista"}
      </Button>
    </form>
  );
}
