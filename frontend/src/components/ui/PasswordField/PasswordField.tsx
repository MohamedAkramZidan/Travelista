import { useState } from "react";
import { FormField, type FormFieldProps } from "../FormField/FormField";
import styles from "./PasswordField.module.css";

export type PasswordFieldProps = Omit<FormFieldProps, "type" | "rightSlot">;

export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FormField
      {...props}
      type={visible ? "text" : "password"}
      rightSlot={
        <button
          type="button"
          className={styles.toggleBtn}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? "Hide" : "Show"}
        </button>
      }
    />
  );
}
