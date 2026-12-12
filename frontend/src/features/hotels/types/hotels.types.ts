import type { CurrencyCode } from "../../../types/common";
import type { Hotel, StaySearchQuery } from "../../../types/travel";

export const PROPERTY_TYPES = [
  "Hotels",
  "Apartments",
  "Resorts",
  "Villas",
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const HOTEL_FACILITIES = [
  "Swimming pool",
  "Free Wi-Fi",
  "Airport shuttle",
  "Breakfast included",
] as const;
export type HotelFacility = (typeof HOTEL_FACILITIES)[number];

export const HOTEL_SORT_OPTIONS = [
  "top-picks",
  "price-asc",
  "price-desc",
  "rating-desc",
] as const;
export type HotelSortOption = (typeof HOTEL_SORT_OPTIONS)[number];

export interface HotelListing extends Hotel {
  neighbourhood: string;
  starRating: 3 | 4 | 5;
  propertyType: PropertyType;
  reviewScore: number;
  reviewLabel: string;
  reviewCount: number;
  imageSrc: string;
  imageAlt: string;
  photoBadge?: string;
  amenities: readonly string[];
  facilities: readonly HotelFacility[];
  freeCancellation: boolean;
  availabilityNote: string;
  pricePerNight: number;
  currency: CurrencyCode;
}

export interface HotelFilterState {
  maxBudgetPerNight: number;
  starRatings: readonly number[];
  propertyTypes: readonly PropertyType[];
  facilities: readonly HotelFacility[];
}

export interface HotelSearchPanelProps {
  searchState: StaySearchQuery;
  onUpdateSearch: <K extends keyof StaySearchQuery>(
    field: K,
    value: StaySearchQuery[K]
  ) => void;
  onSearch: () => void;
}

export interface HotelFiltersSidebarProps {
  filters: HotelFilterState;
  starCounts: Record<number, number>;
  propertyTypeCounts: Record<PropertyType, number>;
  onChangeFilters: (next: HotelFilterState) => void;
  onClearAll: () => void;
}

export interface HotelResultCardProps {
  hotel: HotelListing;
  nights: number;
  adults: number;
  onViewRooms: (hotel: HotelListing) => void;
}

export interface HotelResultsListProps {
  hotels: readonly HotelListing[];
  destinationLabel: string;
  dateSummary: string;
  occupancySummary: string;
  nights: number;
  adults: number;
  sortBy: HotelSortOption;
  onChangeSort: (sort: HotelSortOption) => void;
  onViewRooms: (hotel: HotelListing) => void;
  onExploreFilters: () => void;
}
