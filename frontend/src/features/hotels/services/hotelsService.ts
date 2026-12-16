import { api } from "../../../lib/http";
import type {
  HotelFacility,
  HotelFilterState,
  HotelListing,
  HotelSortOption,
  PropertyType,
} from "../types/hotels.types";

export const DEFAULT_HOTEL_FILTERS: HotelFilterState = {
  maxBudgetPerNight: 500,
  starRatings: [],
  propertyTypes: [],
  facilities: [],
};

interface BackendHotel {
  hotel_id: string;
  name: string;
  street: string;
  city: string;
  country: string;
  star_rating: number | null;
  neighbourhood: string | null;
  property_type: string | null;
  review_score: number | null;
  review_count: number | null;
  image_src: string | null;
  image_alt: string | null;
  facilities: string[] | null;
  free_cancellation: boolean;
  price_from: number;
  currency: string;
  room_types: number;
}

const FALLBACK_IMAGE =
  "https://doop.design/photos/pexels/271624.jpeg?h=650&w=940";

function reviewLabel(score: number): string {
  if (score >= 9.5) return "Exceptional";
  if (score >= 9) return "Wonderful";
  if (score >= 8) return "Very good";
  return "Good";
}

function mapHotel(row: BackendHotel): HotelListing {
  const facilities = (row.facilities ?? []) as HotelFacility[];
  const star = row.star_rating ?? 3;
  return {
    hotel_id: row.hotel_id,
    name: row.name,
    street: row.street,
    city: row.city,
    country: row.country,
    neighbourhood: row.neighbourhood ?? row.city,
    starRating: (star >= 5 ? 5 : star >= 4 ? 4 : 3) as 3 | 4 | 5,
    propertyType: (row.property_type ?? "Hotels") as PropertyType,
    reviewScore: row.review_score ?? 8,
    reviewLabel: reviewLabel(row.review_score ?? 8),
    reviewCount: row.review_count ?? 0,
    imageSrc: row.image_src ?? FALLBACK_IMAGE,
    imageAlt: row.image_alt ?? `${row.name} in ${row.city}`,
    amenities: facilities,
    facilities,
    freeCancellation: row.free_cancellation,
    availabilityNote:
      row.room_types > 0
        ? `${row.room_types} room type${row.room_types === 1 ? "" : "s"} available`
        : "Check availability",
    pricePerNight: row.price_from,
    currency: row.currency as HotelListing["currency"],
  };
}

export interface HotelSearchResult {
  hotels: HotelListing[];
  total: number;
  totalPages: number;
}

export async function fetchHotels(params: {
  city?: string;
  country?: string;
  page?: number;
  limit?: number;
} = {}): Promise<HotelSearchResult> {
  const query = new URLSearchParams();
  if (params.city) query.set("city", params.city);
  if (params.country) query.set("country", params.country);
  query.set("page", String(params.page ?? 1));
  query.set("limit", String(params.limit ?? 50));
  const result = await api.get<BackendHotel[]>(
    `/api/v1/hotels?${query.toString()}`,
    { auth: false }
  );
  return {
    hotels: result.data.map(mapHotel),
    total: result.meta?.total ?? result.data.length,
    totalPages: result.meta?.totalPages ?? 1,
  };
}

export interface BackendRoom {
  room_id: string;
  hotel_id: string;
  name: string;
  room_type: string | null;
  capacity: number;
  price_per_night: number;
  total_rooms: number;
  currency: string;
  available: number;
}

export async function fetchHotelRooms(
  hotelId: string,
  checkIn: string,
  checkOut: string,
  guests: number
): Promise<BackendRoom[]> {
  const query = new URLSearchParams({
    check_in: checkIn,
    check_out: checkOut,
    guests: String(guests),
  });
  const result = await api.get<BackendRoom[]>(
    `/api/v1/hotels/${hotelId}/rooms?${query.toString()}`,
    { auth: false }
  );
  return result.data;
}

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
