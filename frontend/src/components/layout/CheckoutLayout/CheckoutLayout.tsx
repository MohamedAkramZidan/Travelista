import { Fragment } from "react";
import { ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import Brand from "../../brand";
import { CheckoutStepper } from "../../ui";
import type { CheckoutLayoutProps } from "../layout.types";
import styles from "./CheckoutLayout.module.css";

export function CheckoutLayout({
  breadcrumbs,
  steps,
  currentStep,
  eyebrow,
  title,
  subtitle,
  sidebar,
  children,
}: CheckoutLayoutProps) {
  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.nav}>
          <Brand size="compact" />
          <div className={styles.secure}>
            <ShieldCheck
              size={14}
              strokeWidth={2.2}
              className={styles.secureIcon}
              aria-hidden="true"
            />
            <b>Secure checkout</b>
            <span className={styles.secureText}>
              · Your details are protected
            </span>
          </div>
        </div>
      </header>

      <main className={styles.wrap}>
        <nav className={styles.crumb} aria-label="Breadcrumb">
          {breadcrumbs.map((item, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <Fragment key={item.label}>
                {idx > 0 ? <span aria-hidden="true">›</span> : null}
                {isLast ? (
                  <b>{item.label}</b>
                ) : item.to ? (
                  <Link to={item.to}>{item.label}</Link>
                ) : (
                  <span>{item.label}</span>
                )}
              </Fragment>
            );
          })}
        </nav>

        <CheckoutStepper steps={steps} currentStep={currentStep} />

        <div className={styles.heading}>
          <div className={styles.eyebrow}>{eyebrow}</div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>

        <div className={styles.layout}>
          <section>{children}</section>
          {sidebar}
        </div>

        <footer className={styles.footer}>
          Travelista · Your journey, thoughtfully booked · Prices shown are
          illustrative
        </footer>
      </main>
    </div>
  );
}
