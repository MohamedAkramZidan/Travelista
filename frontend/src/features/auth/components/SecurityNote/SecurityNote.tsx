import { ShieldCheck } from "lucide-react";
import type { SecurityNoteProps } from "../../types/auth.types";
import styles from "./SecurityNote.module.css";

export function SecurityNote({
  text = "Your information is encrypted and secure",
}: SecurityNoteProps) {
  return (
    <div className={styles.secure}>
      <ShieldCheck className={styles.icon} size={13} strokeWidth={2} />
      <span>{text}</span>
    </div>
  );
}
