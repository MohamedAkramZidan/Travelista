import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import { CABIN_CLASSES, type CabinClass } from "../../../types/common";
import {
  DEFAULT_FLIGHT_FILTERS,
  fetchAirports,
  fetchFlights,
  filterAndSortFlights,
} from "../services/flightsService";
import type { Airport } from "../../../types/travel";
import type {
  FlightFilterState,
  FlightOffer,
  FlightSearchFormState,
  FlightSortOption,
} from "../types/flights.types";

function parseCabinParam(raw: string | null): CabinClass {
  if (raw && (CABIN_CLASSES as readonly string[]).includes(raw)) {
    return raw as CabinClass;
  }
  return "Economy";
}

// The catalogue seeds flights relative to the migration time, starting a week
// out, so the initial search must not point at a fixed calendar date.
function defaultDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function formatShortSummaryDate(dateStr: string | null): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

export function useFlights() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [airports, setAirports] = useState<Airport[]>([]);
  const [offers, setOffers] = useState<FlightOffer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchState, setSearchState] = useState<FlightSearchFormState>(() => {
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    const depParam = searchParams.get("departure");
    const retParam = searchParams.get("return");
    const adultsParam = Number(searchParams.get("adults"));
    const childrenParam = Number(searchParams.get("children"));
    const infantsParam = Number(searchParams.get("infants"));

    return {
      tripType: "round-trip",
      directOnly: false,
      origin: fromParam || "HBE",
      destination: toParam || "IST",
      departureDate: depParam || defaultDate(7),
      returnDate: retParam || defaultDate(14),
      travelers: {
        adults:
          Number.isFinite(adultsParam) && adultsParam >= 1 ? adultsParam : 2,
        children:
          Number.isFinite(childrenParam) && childrenParam >= 0
            ? childrenParam
            : 0,
        infants:
          Number.isFinite(infantsParam) && infantsParam >= 0 ? infantsParam : 0,
      },
      cabinClass: parseCabinParam(searchParams.get("cabin")),
    };
  });

  const [filters, setFilters] = useState<FlightFilterState>(
    DEFAULT_FLIGHT_FILTERS
  );
  const [sortBy, setSortBy] = useState<FlightSortOption>("recommended");

  function handleUpdateSearch<K extends keyof FlightSearchFormState>(
    field: K,
    value: FlightSearchFormState[K]
  ) {
    setSearchState((prev) => ({ ...prev, [field]: value }));
  }

  function handleSwapAirports() {
    setSearchState((prev) => ({
      ...prev,
      origin: prev.destination || prev.origin,
      destination: prev.origin,
    }));
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FLIGHT_FILTERS);
  }

  const loadFlights = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchFlights({
        origin: searchState.origin,
        destination: searchState.destination,
        departureDate: searchState.departureDate,
        page: 1,
        limit: 50,
      });
      setOffers(result.offers);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load flights."
      );
    } finally {
      setIsLoading(false);
    }
  }, [searchState.origin, searchState.destination, searchState.departureDate]);

  useEffect(() => {
    fetchAirports()
      .then(setAirports)
      .catch(() => setAirports([]));
  }, []);

  useEffect(() => {
    void loadFlights();
  }, [loadFlights]);

  function handleSearch() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    void loadFlights();
  }

  function handleSelectFlight(flight: FlightOffer) {
    navigate(ROUTES.FLIGHT_CHECKOUT_FARE, {
      state: {
        flight,
        searchState,
      },
    });
  }

  function handleEditSearch() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filteredFlights = useMemo(
    () => filterAndSortFlights(offers, searchState, filters, sortBy),
    [offers, searchState, filters, sortBy]
  );

  const availableAirlines = useMemo(() => {
    const counts = new Map<string, number>();
    for (const offer of offers) {
      counts.set(offer.airline, (counts.get(offer.airline) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [offers]);

  const stopCounts = useMemo(() => {
    let nonstop = 0;
    let oneStop = 0;
    let twoPlusStops = 0;
    for (const offer of offers) {
      if (offer.stops === 0) nonstop += 1;
      else if (offer.stops === 1) oneStop += 1;
      else twoPlusStops += 1;
    }
    return { nonstop, oneStop, twoPlusStops };
  }, [offers]);

  const destinationAirport = airports.find(
    (a) => a.iata_code === searchState.destination
  );
  const destinationCity = destinationAirport?.city ?? searchState.destination;

  const dateSummary =
    searchState.tripType === "one-way" || !searchState.returnDate
      ? formatShortSummaryDate(searchState.departureDate)
      : `${formatShortSummaryDate(searchState.departureDate)} – ${formatShortSummaryDate(searchState.returnDate)}`;

  const totalTravelers =
    searchState.travelers.adults +
    searchState.travelers.children +
    searchState.travelers.infants;
  const travelerSummary = `${totalTravelers} traveller${totalTravelers === 1 ? "" : "s"}`;

  return {
    airports,
    searchState,
    filters,
    sortBy,
    filteredFlights,
    availableAirlines,
    isLoading,
    errorMessage,
    stopCounts,
    destinationCity,
    dateSummary,
    travelerSummary,
    setFilters,
    setSortBy,
    handleUpdateSearch,
    handleSwapAirports,
    handleResetFilters,
    handleSearch,
    handleSelectFlight,
    handleEditSearch,
  };
}
