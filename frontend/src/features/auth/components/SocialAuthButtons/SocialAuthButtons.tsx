import type { SocialAuthButtonsProps } from "../../types/auth.types";
import styles from "./SocialAuthButtons.module.css";

export function SocialAuthButtons({
  onSocialClick,
  disabled = false,
  loadingProvider = null,
}: SocialAuthButtonsProps) {
  const isBusy = disabled || loadingProvider !== null;

  return (
    <div className={styles.social}>
      <button
        type="button"
        className={styles.socialBtn}
        disabled={isBusy}
        onClick={() => onSocialClick("google")}
      >
        <svg className={styles.icon} viewBox="0 0 48 48" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.73 7.18l7.66 5.95c4.47-4.13 7.11-10.2 7.11-17.6z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.66-5.95c-2.13 1.45-4.86 2.3-8.24 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
        </svg>
        <span>
          {loadingProvider === "google" ? "Connecting..." : "Continue with Google"}
        </span>
      </button>

      <button
        type="button"
        className={styles.socialBtn}
        disabled={isBusy}
        onClick={() => onSocialClick("apple")}
      >
        <svg
          className={styles.icon}
          viewBox="0 0 24 24"
          fill="#071b49"
          aria-hidden="true"
        >
          <path d="M16.37 12.2c.02 2.16 1.9 2.88 1.92 2.89-.02.05-.3 1.03-.99 2.04-.6.88-1.23 1.75-2.22 1.77-.97.02-1.28-.57-2.39-.57-1.1 0-1.45.55-2.36.59-.95.04-1.67-.95-2.28-1.82-1.24-1.79-2.18-5.06-.91-7.27.63-1.09 1.76-1.78 2.98-1.8.93-.02 1.81.63 2.39.63.57 0 1.65-.78 2.78-.67.47.02 1.8.19 2.65 1.43-.07.04-1.58.92-1.57 2.78ZM14.7 5.6c.5-.61.84-1.46.75-2.3-.72.03-1.59.48-2.1 1.09-.46.54-.86 1.4-.75 2.22.8.06 1.61-.41 2.1-1.01Z" />
        </svg>
        <span>{loadingProvider === "apple" ? "Connecting..." : "Apple"}</span>
      </button>
    </div>
  );
}
