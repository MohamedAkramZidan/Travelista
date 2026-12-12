import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import type { StaySearchQuery } from "../../../types/travel";
import {
  DEFAULT_HOTEL_FILTERS,
  filterAndSortHotels,
  MOCK_HOTELS,
} from "../services/hotelsService";
import {
  PROPERTY_TYPES,
  type HotelFilterState,
  type HotelListing,
  type HotelSortOption,
  type PropertyType,
} from "../types/hotels.types";

function formatShortDay(dateStr: string | null): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

function getNightsCount(start: string, end: string | null): number {
  if (!end) return 1;
  const s = new Date(`${start}T00:00:00`).getTime();
  const e = new Date(`${end}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 1;
  return Math.round((e - s) / 86400000);
}

export function useHotels() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [searchState, setSearchState] = useState<StaySearchQuery>(() => {
    const cityParam =
      searchParams.get("city") || searchParams.get("destination") || "Santorini";
    const checkInParam = searchParams.get("checkIn") || "2026-12-18";
    const checkOutParam = searchParams.get("checkOut") || "2026-12-25";
    const adultsParam = Number(searchParams.get("adults"));
    const childrenParam = Number(searchParams.get("children"));
    const roomsParam = Number(searchParams.get("rooms"));

    return {
      destination: cityParam,
      checkIn: checkInParam,
      checkOut: checkOutParam,
      occupancy: {
        adults:
          Number.isFinite(adultsParam) && adultsParam >= 1 ? adultsParam : 2,
        children:
          Number.isFinite(childrenParam) && childrenParam >= 0
            ? childrenParam
            : 0,
        rooms:
          Number.isFinite(roomsParam) && roomsParam >= 1 ? roomsParam : 1,
      },
    };
  });

  const [filters, setFilters] = useState<HotelFilterState>(
    DEFAULT_HOTEL_FILTERS
  );
  const [sortBy, setSortBy] = useState<HotelSortOption>("top-picks");

  function handleUpdateSearch<K extends keyof StaySearchQuery>(
    field: K,
    value: StaySearchQuery[K]
  ) {
    setSearchState((prev) => ({ ...prev, [field]: value }));
  }

  function handleClearFilters() {
    setFilters(DEFAULT_HOTEL_FILTERS);
  }

  function handleSearch() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleViewRooms(hotel: HotelListing) {
    navigate(ROUTES.STAY_CHECKOUT_GUEST, {
      state: {
        hotel,
        searchState,
      },
    });
  }

  function handleExploreFilters() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filteredHotels = useMemo(
    () =>
      filterAndSortHotels(
        MOCK_HOTELS,
        searchState.destination,
        filters,
        sortBy
      ),
    [searchState.destination, filters, sortBy]
  );

  const starCounts = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0 };
    for (const hotel of MOCK_HOTELS) {
      counts[hotel.starRating] = (counts[hotel.starRating] ?? 0) + 1;
    }
    return counts;
  }, []);

  const propertyTypeCounts = useMemo(() => {
    const counts = Object.fromEntries(
      PROPERTY_TYPES.map((type) => [type, 0])
    ) as Record<PropertyType, number>;
    for (const hotel of MOCK_HOTELS) {
      counts[hotel.propertyType] += 1;
    }
    return counts;
  }, []);

  const nights = getNightsCount(searchState.checkIn, searchState.checkOut);
  const destinationLabel = searchState.destination.trim() || "Santorini";
  const dateSummary = searchState.checkOut
    ? `${formatShortDay(searchState.checkIn)} – ${formatShortDay(searchState.checkOut)}`
    : formatShortDay(searchState.checkIn);

  const totalGuests =
    searchState.occupancy.adults + searchState.occupancy.children;
  const occupancySummary = `${totalGuests} guest${totalGuests === 1 ? "" : "s"}, ${searchState.occupancy.rooms} room${searchState.occupancy.rooms === 1 ? "" : "s"}`;

  return {
    searchState,
    filters,
    sortBy,
    filteredHotels,
    starCounts,
    propertyTypeCounts,
    nights,
    destinationLabel,
    dateSummary,
    occupancySummary,
    setFilters,
    setSortBy,
    handleUpdateSearch,
    handleClearFilters,
    handleSearch,
    handleViewRooms,
    handleExploreFilters,
  };
}
