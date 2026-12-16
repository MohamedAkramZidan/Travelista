import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import type { FlightSearchQuery, StaySearchQuery } from "../../../types/travel";
import { fetchAirports } from "../../flights/services/flightsService";
import type { Airport } from "../../../types/travel";
import {
  DEFAULT_FLIGHT_SEARCH_QUERY,
  DEFAULT_STAY_SEARCH_QUERY,
  FEATURED_DESTINATIONS,
  HOME_ASSURANCE_ITEMS,
} from "../services/homeService";
import type { FeaturedDestination, SearchMode } from "../types/home.types";

export function useHome() {
  const navigate = useNavigate();

  const [mode, setMode] = useState<SearchMode>("flights");
  const [flightQuery, setFlightQuery] = useState<FlightSearchQuery>(
    DEFAULT_FLIGHT_SEARCH_QUERY
  );
  const [stayQuery, setStayQuery] = useState<StaySearchQuery>(
    DEFAULT_STAY_SEARCH_QUERY
  );
  const [selectedDestination, setSelectedDestination] =
    useState<FeaturedDestination | null>(null);
  const [airports, setAirports] = useState<Airport[]>([]);

  useEffect(() => {
    fetchAirports()
      .then(setAirports)
      .catch(() => setAirports([]));
  }, []);

  function handleFlightQueryChange<K extends keyof FlightSearchQuery>(
    field: K,
    value: FlightSearchQuery[K]
  ) {
    setFlightQuery((prev) => ({ ...prev, [field]: value }));
  }

  function handleStayQueryChange<K extends keyof StaySearchQuery>(
    field: K,
    value: StaySearchQuery[K]
  ) {
    setStayQuery((prev) => ({ ...prev, [field]: value }));
  }

  function handleSwapAirports() {
    setFlightQuery((prev) => ({
      ...prev,
      origin: prev.destination || prev.origin,
      destination: prev.origin,
    }));
  }

  function handleSearch() {
    if (mode === "flights") {
      const params = new URLSearchParams({
        from: flightQuery.origin,
        to: flightQuery.destination,
        departure: flightQuery.departureDate,
        return: flightQuery.returnDate ?? "",
        adults: String(flightQuery.travelers.adults),
        children: String(flightQuery.travelers.children),
        infants: String(flightQuery.travelers.infants),
        cabin: flightQuery.cabinClass,
      });
      navigate(`${ROUTES.FLIGHTS}?${params.toString()}`);
      return;
    }

    const params = new URLSearchParams({
      destination: stayQuery.destination,
      checkIn: stayQuery.checkIn,
      checkOut: stayQuery.checkOut ?? "",
      adults: String(stayQuery.occupancy.adults),
      children: String(stayQuery.occupancy.children),
      rooms: String(stayQuery.occupancy.rooms),
    });
    navigate(`${ROUTES.HOTELS}?${params.toString()}`);
  }

  const handleCloseModal = useCallback(() => {
    setSelectedDestination(null);
  }, []);

  function handleBookFlight(destination: FeaturedDestination) {
    setSelectedDestination(null);
    const params = new URLSearchParams({
      from: flightQuery.origin,
      to: destination.airportCode,
    });
    navigate(`${ROUTES.FLIGHTS}?${params.toString()}`);
  }

  function handleBookStay(destination: FeaturedDestination) {
    setSelectedDestination(null);
    const params = new URLSearchParams({
      city: destination.city,
    });
    navigate(`${ROUTES.HOTELS}?${params.toString()}`);
  }

  function handleStartExploring() {
    navigate(ROUTES.FLIGHTS);
  }

  function handleExploreAll() {
    navigate(ROUTES.HOTELS);
  }

  return {
    airports,
    destinations: FEATURED_DESTINATIONS,
    assuranceItems: HOME_ASSURANCE_ITEMS,
    mode,
    setMode,
    flightQuery,
    stayQuery,
    selectedDestination,
    setSelectedDestination,
    handleCloseModal,
    handleFlightQueryChange,
    handleStayQueryChange,
    handleSwapAirports,
    handleSearch,
    handleBookFlight,
    handleBookStay,
    handleStartExploring,
    handleExploreAll,
  };
}
