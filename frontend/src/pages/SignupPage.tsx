import { Link, useNavigate } from "react-router-dom";
import Brand from "../components/brand";
import {
  AuthDivider,
  AuthLayout,
  SecurityNote,
  SignupBenefitsList,
  SignupForm,
  SocialAuthButtons,
  useSignup,
} from "../features/auth";
import { ROUTES } from "../router/routes";
import styles from "./SignupPage.module.css";

const SIGNUP_VISUAL_IMAGE =
  "https://doop.design/photos/pexels/19894545.jpeg?h=1400&w=1100";

const SIGNUP_BENEFITS = [
  "Save your traveller details for faster bookings",
  "Keep flights and hotel reservations together",
  "Manage your trips whenever you need",
] as const;

export function SignupPage() {
  const navigate = useNavigate();

  const {
    values,
    errors,
    isSubmitting,
    loadingProvider,
    handleChange,
    handleSubmit,
    handleSocialSignup,
  } = useSignup({
    onSuccess: () => {
      navigate(ROUTES.HOME);
    },
  });

  return (
    <AuthLayout
      imageSrc={SIGNUP_VISUAL_IMAGE}
      imageAlt="Dubai skyline at golden hour"
      eyebrow="A BETTER WAY TO GET AWAY"
      title="Make room for more places, more stories."
      description="Create your Travelista account and bring your flights, stays, and travel plans together from the very first booking."
      visualExtra={<SignupBenefitsList items={SIGNUP_BENEFITS} />}
    >
      <div className={styles.mobileBrand}>
        <Brand size="compact" />
      </div>

      <div className={styles.formTop}>
        Already have an account? <Link to={ROUTES.LOGIN}>Log in</Link>
      </div>

      <h2 className={styles.heading}>Create your account</h2>
      <p className={styles.sub}>
        A few details and you’re ready to plan your next trip.
      </p>

      <div className={styles.socialWrap}>
        <SocialAuthButtons
          onSocialClick={handleSocialSignup}
          disabled={isSubmitting}
          loadingProvider={loadingProvider}
        />
      </div>

      <AuthDivider label="OR SIGN UP WITH EMAIL" />

      <SignupForm
        values={values}
        errors={errors}
        isSubmitting={isSubmitting}
        onChange={handleChange}
        onSubmit={handleSubmit}
      />

      <SecurityNote />
    </AuthLayout>
  );
}
