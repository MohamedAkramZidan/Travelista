import { Home, Plane, ShieldCheck } from "lucide-react";
import type {
  AssuranceIconType,
  AssuranceStripProps,
} from "../../types/home.types";
import styles from "./AssuranceStrip.module.css";

function renderIcon(icon: AssuranceIconType) {
  switch (icon) {
    case "stay":
      return <Home size={18} strokeWidth={1.8} />;
    case "flight":
      return <Plane size={18} strokeWidth={1.8} />;
    case "shield":
      return <ShieldCheck size={18} strokeWidth={1.8} />;
  }
}

export function AssuranceStrip({ items }: AssuranceStripProps) {
  return (
    <section className={styles.strip} aria-label="Travelista highlights">
      {items.map((item) => (
        <div key={item.id} className={styles.item}>
          <span className={styles.icon} aria-hidden="true">
            {renderIcon(item.icon)}
          </span>
          <div>
            <strong>{item.title}</strong>
            <small>{item.subtitle}</small>
          </div>
        </div>
      ))}
    </section>
  );
}
