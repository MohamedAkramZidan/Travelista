import { useState } from "react";
import { MainLayout } from "../components/layout";
import { getStoredSession, logout } from "../features/auth";
import {
  AssuranceStrip,
  CityPreviewModal,
  DestinationGrid,
  HeroSection,
  QuickSearchCard,
  useHome,
} from "../features/home";

export function HomePage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);

  const {
    airports,
    destinations,
    assuranceItems,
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
  } = useHome();

  function handleLogout() {
    logout();
    setUser(null);
  }

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <HeroSection onStartExploring={handleStartExploring} />

      <QuickSearchCard
        airports={airports}
        mode={mode}
        onModeChange={setMode}
        flightQuery={flightQuery}
        stayQuery={stayQuery}
        onFlightQueryChange={handleFlightQueryChange}
        onStayQueryChange={handleStayQueryChange}
        onSwapAirports={handleSwapAirports}
        onSearch={handleSearch}
      />

      <DestinationGrid
        destinations={destinations}
        onSelectDestination={setSelectedDestination}
        onExploreAll={handleExploreAll}
      />

      <AssuranceStrip items={assuranceItems} />

      <CityPreviewModal
        destination={selectedDestination}
        onClose={handleCloseModal}
        onBookFlight={handleBookFlight}
        onBookStay={handleBookStay}
      />
    </MainLayout>
  );
}
