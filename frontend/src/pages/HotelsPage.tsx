import { useState } from "react";
import { Check } from "lucide-react";
import { MainLayout } from "../components/layout";
import { getStoredSession, logout } from "../features/auth";
import {
  HotelFiltersSidebar,
  HotelResultsList,
  HotelSearchPanel,
  useHotels,
} from "../features/hotels";
import styles from "./HotelsPage.module.css";

export function HotelsPage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);

  const {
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
  } = useHotels();

  function handleLogout() {
    logout();
    setUser(null);
  }

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className={styles.page}>
        <section className={styles.intro}>
          <div>
            <div className={styles.eyebrow}>FIND YOUR PERFECT STAY</div>
            <h1>Stay somewhere unforgettable.</h1>
            <p>
              Explore stays that make every part of your trip feel just right.
            </p>
          </div>
          <div className={styles.trust}>
            <span className={styles.trustCheck} aria-hidden="true">
              <Check size={12} strokeWidth={2.8} />
            </span>
            <span>Handpicked stays · Clear prices · Easy booking</span>
          </div>
        </section>

        <HotelSearchPanel
          searchState={searchState}
          onUpdateSearch={handleUpdateSearch}
          onSearch={handleSearch}
        />

        <section className={styles.content}>
          <HotelFiltersSidebar
            filters={filters}
            starCounts={starCounts}
            propertyTypeCounts={propertyTypeCounts}
            onChangeFilters={setFilters}
            onClearAll={handleClearFilters}
          />

          <HotelResultsList
            hotels={filteredHotels}
            destinationLabel={destinationLabel}
            dateSummary={dateSummary}
            occupancySummary={occupancySummary}
            nights={nights}
            adults={searchState.occupancy.adults}
            sortBy={sortBy}
            onChangeSort={setSortBy}
            onViewRooms={handleViewRooms}
            onExploreFilters={handleExploreFilters}
          />
        </section>
      </div>
    </MainLayout>
  );
}
