import { useState } from "react";
import { Plane } from "lucide-react";
import { MainLayout } from "../components/layout";
import { getStoredSession, logout } from "../features/auth";
import {
  FlightFiltersSidebar,
  FlightResultsList,
  FlightSearchPanel,
  useFlights,
} from "../features/flights";
import styles from "./FlightsPage.module.css";

export function FlightsPage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);

  const {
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
  } = useFlights();

  function handleLogout() {
    logout();
    setUser(null);
  }

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className={styles.page}>
        <section className={styles.intro}>
          <div>
            <div className={styles.eyebrow}>THE JOURNEY STARTS HERE</div>
            <h1>Find a flight that takes you further.</h1>
            <p>
              Compare routes, timings and fares — then choose the journey that
              works for you.
            </p>
          </div>
          <div className={styles.tripChip}>
            <Plane size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>Explore routes worldwide</span>
          </div>
        </section>

        <FlightSearchPanel
          airports={airports}
          searchState={searchState}
          onUpdateSearch={handleUpdateSearch}
          onSwapAirports={handleSwapAirports}
          onSearch={handleSearch}
        />

        <section className={styles.content}>
          <FlightFiltersSidebar
            filters={filters}
            availableAirlines={availableAirlines}
            stopCounts={stopCounts}
            onChangeFilters={setFilters}
            onReset={handleResetFilters}
          />

          <FlightResultsList
            flights={filteredFlights}
            destinationCity={destinationCity}
            dateSummary={dateSummary}
            travelerSummary={travelerSummary}
            sortBy={sortBy}
            tripType={searchState.tripType}
            onChangeSort={setSortBy}
            onSelectFlight={handleSelectFlight}
            onEditSearch={handleEditSearch}
          />
        </section>
      </div>
    </MainLayout>
  );
}
