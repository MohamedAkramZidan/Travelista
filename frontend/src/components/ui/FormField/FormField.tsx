import type { InputHTMLAttributes, ReactNode } from "react";
import styles from "./FormField.module.css";

export interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string;
  rightSlot?: ReactNode;
  containerClassName?: string;
}

export function FormField({
  id,
  label,
  error,
  rightSlot,
  containerClassName,
  className,
  ...inputProps
}: FormFieldProps) {
  const inputClasses = [
    styles.input,
    rightSlot ? styles.inputWithRightSlot : "",
    error ? styles.inputError : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={[styles.field, containerClassName ?? ""].filter(Boolean).join(" ")}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.inputWrap}>
        <input
          id={id}
          className={inputClasses}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
        />
        {rightSlot ? <div className={styles.rightSlot}>{rightSlot}</div> : null}
      </div>
      {error ? (
        <span id={`${id}-error`} className={styles.errorText} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
