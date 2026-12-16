import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import { cancelBooking, fetchBookings } from "../services/bookingsService";
import type {
  BookingFilterTab,
  BookingRecord,
  PastBookingSummary,
} from "../types/bookings.types";

export function useBookings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<BookingFilterTab>("upcoming");
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [pastSummaries, setPastSummaries] = useState<PastBookingSummary[]>([]);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchBookings();
      setBookings(result.bookings);
      setPastSummaries(result.pastSummaries);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load your bookings."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const upcomingBookings = useMemo(
    () => bookings.filter((booking) => booking.tab === "upcoming"),
    [bookings]
  );

  const visibleBookings = useMemo(
    () => bookings.filter((booking) => booking.tab === activeTab),
    [bookings, activeTab]
  );

  const upcomingFlightCount = upcomingBookings.filter(
    (booking) => booking.category === "flight"
  ).length;
  const upcomingHotelCount = upcomingBookings.filter(
    (booking) => booking.category === "hotel"
  ).length;

  function handleViewDocument(booking: BookingRecord) {
    setActionNotice(
      `The ${booking.category === "flight" ? "e-ticket" : "voucher"} for ${booking.reference} will be available here once document delivery is enabled.`
    );
  }

  async function handleManage(booking: BookingRecord) {
    if (booking.tab === "cancelled") {
      setActionNotice(`Booking ${booking.reference} is already cancelled.`);
      return;
    }
    if (!window.confirm(`Cancel booking ${booking.reference}?`)) return;
    try {
      await cancelBooking(booking.id);
      setActionNotice(`Booking ${booking.reference} was cancelled.`);
      await loadBookings();
    } catch (error) {
      setActionNotice(
        error instanceof Error ? error.message : "Could not cancel the booking."
      );
    }
  }

  function handleManageProfile() {
    navigate(ROUTES.ACCOUNT_OVERVIEW);
  }

  function handleContactSupport() {
    setActionNotice(
      "Support centre: our 24/7 travel desk can assist with any booking reference."
    );
  }

  return {
    activeTab,
    setActiveTab,
    visibleBookings,
    isLoading,
    errorMessage,
    upcomingCount: upcomingBookings.length,
    upcomingFlightCount,
    upcomingHotelCount,
    pastSummaries,
    actionNotice,
    dismissNotice: () => setActionNotice(null),
    handleViewDocument,
    handleManage,
    handleManageProfile,
    handleContactSupport,
  };
}
