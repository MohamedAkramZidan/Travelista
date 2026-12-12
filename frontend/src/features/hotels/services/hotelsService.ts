import type {
  HotelFilterState,
  HotelListing,
  HotelSortOption,
} from "../types/hotels.types";

export const DEFAULT_HOTEL_FILTERS: HotelFilterState = {
  maxBudgetPerNight: 500,
  starRatings: [],
  propertyTypes: [],
  facilities: [],
};

export const MOCK_HOTELS: readonly HotelListing[] = [
  {
    hotel_id: "22222222-2222-4222-8222-222222222201",
    name: "Caldera Horizon Suites",
    street: "Imerovigli Cliffside Road",
    city: "Santorini",
    country: "Greece",
    neighbourhood: "Imerovigli",
    starRating: 5,
    propertyType: "Hotels",
    reviewScore: 9.6,
    reviewLabel: "Exceptional",
    reviewCount: 482,
    imageSrc: "https://doop.design/photos/pexels/6507846.jpeg?h=650&w=940",
    imageAlt: "Infinity pool overlooking the Aegean Sea at a Santorini hotel",
    photoBadge: "GUEST FAVORITE",
    amenities: ["Infinity pool", "Sea view", "Free Wi-Fi"],
    facilities: ["Swimming pool", "Free Wi-Fi", "Breakfast included"],
    freeCancellation: true,
    availabilityNote: "ONLY 2 ROOMS LEFT",
    pricePerNight: 177,
    currency: "USD",
  },
  {
    hotel_id: "22222222-2222-4222-8222-222222222202",
    name: "Azure Cove Retreat",
    street: "Oia Promenade 14",
    city: "Santorini",
    country: "Greece",
    neighbourhood: "Oia",
    starRating: 5,
    propertyType: "Resorts",
    reviewScore: 9.3,
    reviewLabel: "Wonderful",
    reviewCount: 316,
    imageSrc: "https://doop.design/photos/pexels/15532710.jpeg?h=650&w=940",
    imageAlt: "White luxury resort architecture and swimming pools in Santorini",
    photoBadge: "LUXURY PICK",
    amenities: ["Outdoor pool", "Spa & wellness", "Restaurant"],
    facilities: [
      "Swimming pool",
      "Free Wi-Fi",
      "Airport shuttle",
      "Breakfast included",
    ],
    freeCancellation: true,
    availabilityNote: "GREAT LOCATION",
    pricePerNight: 226,
    currency: "USD",
  },
  {
    hotel_id: "22222222-2222-4222-8222-222222222203",
    name: "Aegean Light Hotel",
    street: "Kamari Beachfront 8",
    city: "Santorini",
    country: "Greece",
    neighbourhood: "Kamari",
    starRating: 4,
    propertyType: "Hotels",
    reviewScore: 9.0,
    reviewLabel: "Wonderful",
    reviewCount: 207,
    imageSrc: "https://doop.design/photos/pexels/7031731.jpeg?h=650&w=940",
    imageAlt: "Bright contemporary hotel bedroom with natural light",
    photoBadge: "GREAT VALUE",
    amenities: ["Private balcony", "Breakfast", "Free Wi-Fi"],
    facilities: ["Free Wi-Fi", "Breakfast included"],
    freeCancellation: true,
    availabilityNote: "POPULAR WITH COUPLES",
    pricePerNight: 127,
    currency: "USD",
  },
  {
    hotel_id: "22222222-2222-4222-8222-222222222204",
    name: "Bosphorus Terrace Suites",
    street: "Karaköy Waterfront 22",
    city: "Istanbul",
    country: "Türkiye",
    neighbourhood: "Karaköy",
    starRating: 5,
    propertyType: "Hotels",
    reviewScore: 9.4,
    reviewLabel: "Exceptional",
    reviewCount: 389,
    imageSrc: "https://doop.design/photos/pexels/38311018.jpeg?h=650&w=940",
    imageAlt: "Istanbul Bosphorus view",
    photoBadge: "TOP RATED",
    amenities: ["Bosphorus view", "Airport shuttle", "Free Wi-Fi"],
    facilities: ["Free Wi-Fi", "Airport shuttle", "Breakfast included"],
    freeCancellation: true,
    availabilityNote: "BEST VALUE",
    pricePerNight: 154,
    currency: "USD",
  },
  {
    hotel_id: "22222222-2222-4222-8222-222222222205",
    name: "Marina Skyline Residences",
    street: "Dubai Marina Walk 45",
    city: "Dubai",
    country: "United Arab Emirates",
    neighbourhood: "Dubai Marina",
    starRating: 5,
    propertyType: "Apartments",
    reviewScore: 9.2,
    reviewLabel: "Wonderful",
    reviewCount: 512,
    imageSrc: "https://doop.design/photos/pexels/19894545.jpeg?h=650&w=940",
    imageAlt: "Dubai skyline at golden hour",
    photoBadge: "CITY BREAK",
    amenities: ["Infinity pool", "Kitchenette", "Free Wi-Fi"],
    facilities: ["Swimming pool", "Free Wi-Fi", "Airport shuttle"],
    freeCancellation: true,
    availabilityNote: "ONLY 3 LEFT",
    pricePerNight: 198,
    currency: "USD",
  },
];

export function filterAndSortHotels(
  hotels: readonly HotelListing[],
  destination: string,
  filters: HotelFilterState,
  sortBy: HotelSortOption
): HotelListing[] {
  const query = destination.trim().toLowerCase();
  const destinationMatches = query
    ? hotels.filter(
        (h) =>
          h.city.toLowerCase().includes(query) ||
          h.country.toLowerCase().includes(query) ||
          h.name.toLowerCase().includes(query) ||
          h.neighbourhood.toLowerCase().includes(query)
      )
    : hotels;

  const baseList = destinationMatches.length > 0 ? destinationMatches : hotels;

  const filtered = baseList.filter((hotel) => {
    if (
      filters.maxBudgetPerNight < 500 &&
      hotel.pricePerNight > filters.maxBudgetPerNight
    ) {
      return false;
    }
    if (
      filters.starRatings.length > 0 &&
      !filters.starRatings.includes(hotel.starRating)
    ) {
      return false;
    }
    if (
      filters.propertyTypes.length > 0 &&
      !filters.propertyTypes.includes(hotel.propertyType)
    ) {
      return false;
    }
    if (filters.facilities.length > 0) {
      const hasAll = filters.facilities.every((f) =>
        hotel.facilities.includes(f)
      );
      if (!hasAll) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (sortBy) {
    case "price-asc":
      sorted.sort((a, b) => a.pricePerNight - b.pricePerNight);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.pricePerNight - a.pricePerNight);
      break;
    case "rating-desc":
      sorted.sort((a, b) => b.reviewScore - a.reviewScore);
      break;
    case "top-picks":
    default:
      break;
  }

  return sorted;
}
