import type { FlightSearchQuery, StaySearchQuery } from "../../../types/travel";
import type { AssuranceItem, FeaturedDestination } from "../types/home.types";



export const FEATURED_DESTINATIONS: readonly FeaturedDestination[] = [
  {
    id: "dubai",
    city: "Dubai",
    country: "United Arab Emirates",
    tag: "CITY BREAK",
    description:
      "A city of striking contrasts, from iconic modern architecture and desert adventures to lively souks and waterfront escapes.",
    imageSrc:
      "https://doop.design/photos/pexels/19894545.jpeg?h=650&w=940",
    imageAlt: "Dubai skyline at golden hour",
    airportCode: "DXB",
  },
  {
    id: "istanbul",
    city: "Istanbul",
    country: "Türkiye",
    tag: "CULTURE & HISTORY",
    description:
      "Where Europe meets Asia. Explore centuries of history, vibrant bazaars, beautiful waterfronts, and unforgettable food.",
    imageSrc:
      "https://doop.design/photos/pexels/38311018.jpeg?h=650&w=940",
    imageAlt: "Istanbul skyline across the Bosphorus",
    airportCode: "IST",
  },
  {
    id: "cairo",
    city: "Cairo",
    country: "Egypt",
    tag: "A CITY OF STORIES",
    description:
      "Discover a city shaped by thousands of years of history, from the nearby pyramids to the Nile and its energetic streets.",
    imageSrc: "https://doop.design/photos/pexels/5996471.jpeg?h=650&w=940",
    imageAlt: "Cairo skyline beside the Nile",
    airportCode: "CAI",
  },
  {
    id: "paris",
    city: "Paris",
    country: "France",
    tag: "THE ROMANTIC CLASSIC",
    description:
      "Enjoy timeless architecture, world-class museums, charming neighbourhoods, and cafés along the Seine.",
    imageSrc:
      "https://doop.design/photos/pexels/37783983.jpeg?h=650&w=940",
    imageAlt: "Eiffel Tower and the Seine in Paris",
    airportCode: "CDG",
  },
];

export const HOME_ASSURANCE_ITEMS: readonly AssuranceItem[] = [
  {
    id: "stays",
    title: "Stays worth coming home to",
    subtitle: "Compare rooms and find the right fit.",
    icon: "stay",
  },
  {
    id: "flights",
    title: "Flights that fit your plans",
    subtitle: "Explore routes, dates and cabin options.",
    icon: "flight",
  },
  {
    id: "details",
    title: "Every detail, in one place",
    subtitle: "Keep your trips and bookings organized.",
    icon: "shield",
  },
];

function defaultDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

export const DEFAULT_FLIGHT_SEARCH_QUERY: FlightSearchQuery = {
  origin: "HBE",
  destination: "",
  departureDate: defaultDate(7),
  returnDate: defaultDate(14),
  travelers: {
    adults: 1,
    children: 0,
    infants: 0,
  },
  cabinClass: "Economy",
};

export const DEFAULT_STAY_SEARCH_QUERY: StaySearchQuery = {
  destination: "",
  checkIn: defaultDate(7),
  checkOut: defaultDate(10),
  occupancy: {
    adults: 2,
    children: 0,
    rooms: 1,
  },
};
