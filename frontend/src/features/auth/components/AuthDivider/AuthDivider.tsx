import type { AuthDividerProps } from "../../types/auth.types";
import styles from "./AuthDivider.module.css";

export function AuthDivider({ label }: AuthDividerProps) {
  return <div className={styles.divider}>{label}</div>;
}
