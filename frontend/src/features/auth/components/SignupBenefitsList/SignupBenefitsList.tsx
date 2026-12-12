import { Check } from "lucide-react";
import type { SignupBenefitsListProps } from "../../types/auth.types";
import styles from "./SignupBenefitsList.module.css";

export function SignupBenefitsList({ items }: SignupBenefitsListProps) {
  return (
    <div className={styles.benefits}>
      {items.map((item) => (
        <div key={item} className={styles.benefit}>
          <span className={styles.icon} aria-hidden="true">
            <Check size={12} strokeWidth={2.6} />
          </span>
          <span>{item}</span>
        </div>
      ))}
    </div>
  );
}
