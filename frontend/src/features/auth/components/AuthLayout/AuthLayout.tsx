import Brand from "../../../../components/brand";
import type { AuthLayoutProps } from "../../types/auth.types";
import styles from "./AuthLayout.module.css";

export function AuthLayout({
  imageSrc,
  imageAlt,
  eyebrow,
  title,
  description,
  visualExtra,
  children,
}: AuthLayoutProps) {
  return (
    <main className={styles.page}>
      <section className={styles.visual}>
        <div className={styles.brandWrap}>
          <Brand variant="dark" />
        </div>
        <img className={styles.visualImg} src={imageSrc} alt={imageAlt} />
        <div className={styles.visualCopy}>
          <div className={styles.eyebrow}>{eyebrow}</div>
          <h1>{title}</h1>
          <p>{description}</p>
          {visualExtra}
        </div>
        <div className={styles.visualFoot}>
          <span>© 2026 Travelista</span>
          <span>Travel better, every time.</span>
        </div>
      </section>

      <section className={styles.formSide}>
        <div className={styles.formWrap}>{children}</div>
      </section>
    </main>
  );
}
