import { FileText, HelpCircle, Home, ShieldCheck, User } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { ROUTES, type AppRoute } from "../../../router/routes";
import type { AccountLayoutProps } from "../layout.types";
import { MainLayout } from "../MainLayout/MainLayout";
import styles from "./AccountLayout.module.css";

const ACCOUNT_NAV_ITEMS: readonly {
  label: string;
  to: AppRoute;
  icon: "overview" | "personal" | "documents" | "security";
}[] = [
  { label: "Account overview", to: ROUTES.ACCOUNT_OVERVIEW, icon: "overview" },
  {
    label: "Personal information",
    to: ROUTES.ACCOUNT_PERSONAL,
    icon: "personal",
  },
  { label: "Travel documents", to: ROUTES.ACCOUNT_DOCUMENTS, icon: "documents" },
  { label: "Login & security", to: ROUTES.ACCOUNT_SECURITY, icon: "security" },
];

function renderNavIcon(
  icon: "overview" | "personal" | "documents" | "security"
) {
  switch (icon) {
    case "overview":
      return <Home size={14} strokeWidth={2} />;
    case "personal":
      return <User size={14} strokeWidth={2} />;
    case "documents":
      return <FileText size={14} strokeWidth={2} />;
    case "security":
      return <ShieldCheck size={14} strokeWidth={2} />;
  }
}

export function AccountLayout({
  user,
  onLogout,
  breadcrumbCurrent,
  eyebrow = "YOUR TRAVELISTA ACCOUNT",
  title,
  subtitle,
  headerRight,
  children,
}: AccountLayoutProps) {
  return (
    <MainLayout user={user} onLogout={onLogout}>
      <div className={styles.page}>
        <nav className={styles.crumb} aria-label="Breadcrumb">
          <Link to={ROUTES.HOME}>Home</Link>
          <span aria-hidden="true">/</span>
          <Link to={ROUTES.ACCOUNT_OVERVIEW}>Account</Link>
          <span aria-hidden="true">/</span>
          <b>{breadcrumbCurrent}</b>
        </nav>

        <section className={styles.heading}>
          <div>
            <div className={styles.eyebrow}>{eyebrow}</div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          {headerRight}
        </section>

        <div className={styles.layout}>
          <aside className={styles.side} aria-label="Account settings">
            <div className={styles.sideLabel}>ACCOUNT SETTINGS</div>

            {ACCOUNT_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.ACCOUNT_OVERVIEW}
                className={({ isActive }) =>
                  [styles.navItem, isActive ? styles.navItemActive : ""]
                    .filter(Boolean)
                    .join(" ")
                }
              >
                <span className={styles.ico} aria-hidden="true">
                  {renderNavIcon(item.icon)}
                </span>
                <span>{item.label}</span>
              </NavLink>
            ))}

            <div className={styles.sideSep} />

            <Link to={ROUTES.BOOKINGS} className={styles.navItem}>
              <span className={styles.ico} aria-hidden="true">
                <HelpCircle size={14} strokeWidth={2} />
              </span>
              <span>Help &amp; support</span>
            </Link>

            <div className={styles.sideNote}>
              Your information is used to make bookings faster and keep your
              trips organized.
            </div>
          </aside>

          <section className={styles.content}>{children}</section>
        </div>
      </div>
    </MainLayout>
  );
}
