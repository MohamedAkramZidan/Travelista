import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import {
  MOCK_BOOKINGS,
  MOCK_PAST_SUMMARIES,
} from "../services/bookingsService";
import type {
  BookingFilterTab,
  BookingRecord,
} from "../types/bookings.types";

export function useBookings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<BookingFilterTab>("upcoming");
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const upcomingBookings = useMemo(
    () => MOCK_BOOKINGS.filter((b) => b.tab === "upcoming"),
    []
  );

  const visibleBookings = useMemo(
    () => MOCK_BOOKINGS.filter((b) => b.tab === activeTab),
    [activeTab]
  );

  const upcomingFlightCount = upcomingBookings.filter(
    (b) => b.category === "flight"
  ).length;
  const upcomingHotelCount = upcomingBookings.filter(
    (b) => b.category === "hotel"
  ).length;

  function handleViewDocument(booking: BookingRecord) {
    const docName =
      booking.category === "flight" ? "E-ticket" : "Hotel voucher";
    setActionNotice(
      `${docName} for ${booking.reference} will open here once the backend document API is connected.`
    );
  }

  function handleManage(booking: BookingRecord) {
    setActionNotice(
      `Managing reservation ${booking.reference} (${booking.status}) — full modification & cancellation flows will connect to FastAPI.`
    );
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
    upcomingCount: upcomingBookings.length,
    upcomingFlightCount,
    upcomingHotelCount,
    pastSummaries: MOCK_PAST_SUMMARIES,
    actionNotice,
    dismissNotice: () => setActionNotice(null),
    handleViewDocument,
    handleManage,
    handleManageProfile,
    handleContactSupport,
  };
}
