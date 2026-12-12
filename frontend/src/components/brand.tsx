import { Link } from "react-router-dom";
import logo from "../assets/images/travelista-logo.png";
import { ROUTES } from "../router/routes";
import styles from "./Brand.module.css";

export interface BrandProps {
  variant?: "light" | "dark";
  size?: "default" | "compact";
  className?: string;
}

function Brand({
  variant = "light",
  size = "default",
  className,
}: BrandProps) {
  const classes = [
    styles.brand,
    variant === "dark" ? styles.brandDark : "",
    size === "compact" ? styles.compact : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Link className={classes} to={ROUTES.HOME}>
      <img src={logo} alt="Travelista logo" className={styles.logo} />
      <span className={styles.name}>Travelista</span>
    </Link>
  );
}

export default Brand;
