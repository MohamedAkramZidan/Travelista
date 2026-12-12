import { ArrowUpRight } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import Brand from "../../brand";
import type { NavbarProps, NavLinkItem } from "../layout.types";
import styles from "./Navbar.module.css";

const NAV_ITEMS: readonly NavLinkItem[] = [
  { label: "Home", to: ROUTES.HOME },
  { label: "Hotels", to: ROUTES.HOTELS },
  { label: "Flights", to: ROUTES.FLIGHTS },
  { label: "My bookings", to: ROUTES.BOOKINGS },
];

function getInitials(fullName: string): string {
  return fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function Navbar({ user, onLogout }: NavbarProps) {
  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <Brand size="compact" />

        <nav className={styles.links} aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === ROUTES.HOME}
              className={({ isActive }) =>
                [styles.link, isActive ? styles.activeLink : ""]
                  .filter(Boolean)
                  .join(" ")
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.account}>
          {user ? (
            <>
              <Link to={ROUTES.ACCOUNT_OVERVIEW} className={styles.userChip}>
                <span className={styles.avatar}>
                  {getInitials(user.full_name)}
                </span>
                <span>{user.full_name}</span>
              </Link>
              {onLogout ? (
                <button
                  type="button"
                  className={styles.logoutBtn}
                  onClick={onLogout}
                >
                  Log out
                </button>
              ) : null}
            </>
          ) : (
            <>
              <Link to={ROUTES.LOGIN} className={styles.loginLink}>
                Log in
              </Link>
              <Link to={ROUTES.SIGNUP} className={styles.signupCta}>
                <span>Create account</span>
                <ArrowUpRight size={14} strokeWidth={2.4} aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
