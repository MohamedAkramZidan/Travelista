import { Link } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import type { FooterProps } from "../layout.types";
import styles from "./Footer.module.css";

export function Footer(_props: FooterProps) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <Link to={ROUTES.HOME} className={styles.brand}>
          Travelista
        </Link>
        <div className={styles.links}>
          <Link to={ROUTES.HOTELS}>Hotels</Link>
          <Link to={ROUTES.FLIGHTS}>Flights</Link>
          <Link to={ROUTES.BOOKINGS}>My bookings</Link>
          <Link to={ROUTES.ACCOUNT_OVERVIEW}>Help centre</Link>
        </div>
        <div className={styles.copy}>© 2026 Travelista. Travel better.</div>
      </div>
    </footer>
  );
}
