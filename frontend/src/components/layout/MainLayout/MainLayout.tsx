import { Footer } from "../Footer/Footer";
import type { MainLayoutProps } from "../layout.types";
import { Navbar } from "../Navbar/Navbar";
import styles from "./MainLayout.module.css";

export function MainLayout({ user, onLogout, children }: MainLayoutProps) {
  return (
    <div className={styles.shell}>
      <Navbar user={user} onLogout={onLogout} />
      <main className={styles.main}>{children}</main>
      <Footer />
    </div>
  );
}
