import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import { CABIN_CLASSES, type CabinClass } from "../../../types/common";
import {
  DEFAULT_FLIGHT_FILTERS,
  filterAndSortFlights,
  getFlightAirports,
  MOCK_FLIGHT_OFFERS,
} from "../services/flightsService";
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
  const airports = useMemo(() => getFlightAirports(), []);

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
      departureDate: depParam || "2026-12-18",
      returnDate: retParam || "2026-12-25",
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

  function handleSearch() {
    window.scrollTo({ top: 0, behavior: "smooth" });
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
    () =>
      filterAndSortFlights(MOCK_FLIGHT_OFFERS, searchState, filters, sortBy),
    [searchState, filters, sortBy]
  );

  const availableAirlines = useMemo(() => {
    const counts = new Map<string, number>();
    for (const offer of MOCK_FLIGHT_OFFERS) {
      counts.set(offer.airline, (counts.get(offer.airline) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, []);

  const stopCounts = useMemo(() => {
    let nonstop = 0;
    let oneStop = 0;
    let twoPlusStops = 0;
    for (const offer of MOCK_FLIGHT_OFFERS) {
      if (offer.stops === 0) nonstop += 1;
      else if (offer.stops === 1) oneStop += 1;
      else twoPlusStops += 1;
    }
    return { nonstop, oneStop, twoPlusStops };
  }, []);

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
