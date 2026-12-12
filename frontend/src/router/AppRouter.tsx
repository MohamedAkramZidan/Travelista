import { Navigate, Route, Routes } from "react-router-dom";
import { AccountOverviewPage } from "../pages/AccountOverviewPage";
import { LoginSecurityPage } from "../pages/LoginSecurityPage";
import { PersonalInfoPage } from "../pages/PersonalInfoPage";
import { TravelDocumentsPage } from "../pages/TravelDocumentsPage";
import { BookingsPage } from "../pages/BookingsPage";
import { FlightFarePage } from "../pages/FlightFarePage";
import { FlightOptionsPage } from "../pages/FlightOptionsPage";
import { FlightReviewPage } from "../pages/FlightReviewPage";
import { FlightSeatsPage } from "../pages/FlightSeatsPage";
import { FlightsPage } from "../pages/FlightsPage";
import { FlightTravellersPage } from "../pages/FlightTravellersPage";
import { HomePage } from "../pages/HomePage";
import { HotelsPage } from "../pages/HotelsPage";
import { LoginPage } from "../pages/LoginPage";
import { SignupPage } from "../pages/SignupPage";
import { StayGuestPage } from "../pages/StayGuestPage";
import { StayOptionsPage } from "../pages/StayOptionsPage";
import { StayReviewPage } from "../pages/StayReviewPage";
import { ROUTES } from "./routes";

export function AppRouter() {
  return (
    <Routes>
      <Route path={ROUTES.HOME} element={<HomePage />} />
      <Route path={ROUTES.LOGIN} element={<LoginPage />} />
      <Route path={ROUTES.SIGNUP} element={<SignupPage />} />
      <Route path={ROUTES.FLIGHTS} element={<FlightsPage />} />
      <Route
        path={ROUTES.FLIGHT_CHECKOUT_FARE}
        element={<FlightFarePage />}
      />
      <Route
        path={ROUTES.FLIGHT_CHECKOUT_SEATS}
        element={<FlightSeatsPage />}
      />
      <Route
        path={ROUTES.FLIGHT_CHECKOUT_TRAVELLERS}
        element={<FlightTravellersPage />}
      />
      <Route
        path={ROUTES.FLIGHT_CHECKOUT_OPTIONS}
        element={<FlightOptionsPage />}
      />
      <Route
        path={ROUTES.FLIGHT_CHECKOUT_REVIEW}
        element={<FlightReviewPage />}
      />
      <Route path={ROUTES.HOTELS} element={<HotelsPage />} />
      <Route
        path={ROUTES.STAY_CHECKOUT_GUEST}
        element={<StayGuestPage />}
      />
      <Route
        path={ROUTES.STAY_CHECKOUT_OPTIONS}
        element={<StayOptionsPage />}
      />
      <Route
        path={ROUTES.STAY_CHECKOUT_REVIEW}
        element={<StayReviewPage />}
      />
      <Route path={ROUTES.BOOKINGS} element={<BookingsPage />} />
      <Route
        path={ROUTES.ACCOUNT_OVERVIEW}
        element={<AccountOverviewPage />}
      />
      <Route
        path={ROUTES.ACCOUNT_PERSONAL}
        element={<PersonalInfoPage />}
      />
      <Route
        path={ROUTES.ACCOUNT_DOCUMENTS}
        element={<TravelDocumentsPage />}
      />
      <Route
        path={ROUTES.ACCOUNT_SECURITY}
        element={<LoginSecurityPage />}
      />
      <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
    </Routes>
  );
}
