import { Link, useNavigate } from "react-router-dom";
import Brand from "../components/brand";
import {
  AuthDivider,
  AuthLayout,
  LoginForm,
  SecurityNote,
  SocialAuthButtons,
  useLogin,
} from "../features/auth";
import { ROUTES } from "../router/routes";
import styles from "./LoginPage.module.css";

const LOGIN_VISUAL_IMAGE =
  "https://doop.design/photos/pexels/38311018.jpeg?h=1400&w=1100";

export function LoginPage() {
  const navigate = useNavigate();

  const {
    values,
    errors,
    isSubmitting,
    loadingProvider,
    infoMessage,
    handleChange,
    handleSubmit,
    handleSocialLogin,
    handleForgotPassword,
  } = useLogin({
    onSuccess: () => {
      navigate(ROUTES.HOME);
    },
  });

  return (
    <AuthLayout
      imageSrc={LOGIN_VISUAL_IMAGE}
      imageAlt="Istanbul waterfront at sunset"
      eyebrow="YOUR NEXT CHAPTER STARTS HERE"
      title="The world feels closer when you travel."
      description="Sign in to pick up where you left off, manage your reservations, and keep every part of your journey together."
      visualExtra={
        <div className={styles.quote}>
          “Everything was easy to find, from the flight details to the hotel
          confirmation.”
          <strong>— A smoother way to travel</strong>
        </div>
      }
    >
      <div className={styles.mobileBrand}>
        <Brand size="compact" />
      </div>

      <div className={styles.formTop}>
        New to Travelista? <Link to={ROUTES.SIGNUP}>Create an account</Link>
      </div>

      <h2 className={styles.heading}>Welcome back</h2>
      <p className={styles.sub}>
        Log in to access your trips and continue planning your next journey.
      </p>

      <div className={styles.socialWrap}>
        <SocialAuthButtons
          onSocialClick={handleSocialLogin}
          disabled={isSubmitting}
          loadingProvider={loadingProvider}
        />
      </div>

      <AuthDivider label="OR CONTINUE WITH EMAIL" />

      {infoMessage ? (
        <div className={styles.infoBanner} role="status">
          {infoMessage}
        </div>
      ) : null}

      <LoginForm
        values={values}
        errors={errors}
        isSubmitting={isSubmitting}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onForgotPassword={handleForgotPassword}
      />

      <p className={styles.terms}>
        By continuing, you agree to Travelista’s{" "}
        <a href="#terms" onClick={(e) => e.preventDefault()}>
          Terms of Service
        </a>{" "}
        and{" "}
        <a href="#privacy" onClick={(e) => e.preventDefault()}>
          Privacy Policy
        </a>
        .
      </p>

      <SecurityNote />
    </AuthLayout>
  );
}
