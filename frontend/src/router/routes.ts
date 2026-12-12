export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  FLIGHTS: "/flights",
  HOTELS: "/hotels",
  FLIGHT_CHECKOUT_FARE: "/checkout/flight/fare",
  FLIGHT_CHECKOUT_SEATS: "/checkout/flight/seats",
  FLIGHT_CHECKOUT_TRAVELLERS: "/checkout/flight/travellers",
  FLIGHT_CHECKOUT_OPTIONS: "/checkout/flight/options",
  FLIGHT_CHECKOUT_REVIEW: "/checkout/flight/review",
  STAY_CHECKOUT_GUEST: "/checkout/stay/guest",
  STAY_CHECKOUT_OPTIONS: "/checkout/stay/options",
  STAY_CHECKOUT_REVIEW: "/checkout/stay/review",
  BOOKINGS: "/bookings",
  ACCOUNT_OVERVIEW: "/account",
  ACCOUNT_PERSONAL: "/account/personal",
  ACCOUNT_DOCUMENTS: "/account/documents",
  ACCOUNT_SECURITY: "/account/security",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
