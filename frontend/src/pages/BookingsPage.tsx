import { useState } from "react";
import { MainLayout } from "../components/layout";
import { getStoredSession, logout } from "../features/auth";
import {
  BOOKING_FILTER_TABS,
  BookingCard,
  BookingsSidebar,
  BookingStatsGrid,
  RecentlyCompletedList,
  useBookings,
  type BookingFilterTab,
} from "../features/bookings";
import styles from "./BookingsPage.module.css";

const TAB_LABELS: Record<BookingFilterTab, string> = {
  upcoming: "Upcoming",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function BookingsPage() {
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);

  const {
    activeTab,
    setActiveTab,
    visibleBookings,
    upcomingCount,
    upcomingFlightCount,
    upcomingHotelCount,
    pastSummaries,
    actionNotice,
    dismissNotice,
    handleViewDocument,
    handleManage,
    handleManageProfile,
    handleContactSupport,
  } = useBookings();

  function handleLogout() {
    logout();
    setUser(null);
  }

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className={styles.page}>
        <section className={styles.intro}>
          <div>
            <div className={styles.eyebrow}>YOUR TRIPS, ALL IN ONE PLACE</div>
            <h1>Every journey, right where you need it.</h1>
            <p>
              Keep track of upcoming trips, booking details and travel plans.
            </p>
          </div>
          <button
            type="button"
            className={styles.helpBtn}
            onClick={handleContactSupport}
          >
            <span className={styles.helpIcon} aria-hidden="true">
              ?
            </span>
            <span>Need help with a booking?</span>
          </button>
        </section>

        <BookingStatsGrid
          upcomingCount={upcomingCount}
          flightCount={upcomingFlightCount}
          hotelCount={upcomingHotelCount}
        />

        <section className={styles.layout}>
          <div className={styles.bookingArea}>
            <div className={styles.sectionHead}>
              <div>
                <h2>Your bookings</h2>
                <p>Manage your reservations and get ready for your next trip.</p>
              </div>

              <div className={styles.tabs} role="tablist" aria-label="Booking status">
                {BOOKING_FILTER_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    className={[
                      styles.tab,
                      activeTab === tab ? styles.tabActive : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => setActiveTab(tab)}
                  >
                    {TAB_LABELS[tab]}
                    {tab === "upcoming" ? ` ${upcomingCount}` : ""}
                  </button>
                ))}
              </div>
            </div>

            {actionNotice ? (
              <div className={styles.noticeBanner} role="status">
                <span>{actionNotice}</span>
                <button
                  type="button"
                  className={styles.noticeClose}
                  onClick={dismissNotice}
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            {visibleBookings.length === 0 ? (
              <div className={styles.emptyCard}>
                <h3>No {TAB_LABELS[activeTab].toLowerCase()} bookings</h3>
                <p>
                  When you have {TAB_LABELS[activeTab].toLowerCase()} trips,
                  they will appear here.
                </p>
              </div>
            ) : (
              visibleBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onViewDocument={handleViewDocument}
                  onManage={handleManage}
                />
              ))
            )}

            <RecentlyCompletedList
              items={pastSummaries}
              onViewAllHistory={() => setActiveTab("completed")}
            />
          </div>

          <BookingsSidebar
            user={user}
            savedTravellersCount={2}
            onManageProfile={handleManageProfile}
            onContactSupport={handleContactSupport}
          />
        </section>
      </div>
    </MainLayout>
  );
}
