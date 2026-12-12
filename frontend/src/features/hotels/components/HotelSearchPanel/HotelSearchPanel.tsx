import { useCallback, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import { DateRangePopover, GuestsRoomsPopover } from "../../../../components/ui";
import { useDismissable } from "../../../../hooks/useDismissable";
import type { HotelSearchPanelProps } from "../../types/hotels.types";
import styles from "./HotelSearchPanel.module.css";

function formatDisplayDate(dateStr: string | null): string {
  if (!dateStr) return "Choose date";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getNightsCount(start: string, end: string | null): number {
  if (!end) return 0;
  const s = new Date(`${start}T00:00:00`).getTime();
  const e = new Date(`${end}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
  return Math.round((e - s) / 86400000);
}

export function HotelSearchPanel({
  searchState,
  onUpdateSearch,
  onSearch,
}: HotelSearchPanelProps) {
  const [openPopover, setOpenPopover] = useState<"dates" | "guests" | null>(
    null
  );
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closePopover = useCallback(() => setOpenPopover(null), []);
  useDismissable(panelRef, openPopover !== null, closePopover);

  const nights = getNightsCount(searchState.checkIn, searchState.checkOut);
  const totalGuests =
    searchState.occupancy.adults + searchState.occupancy.children;

  return (
    <section
      className={[
        styles.panelWrap,
        openPopover !== null ? styles.panelOpen : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Stay search"
    >
      <div ref={panelRef} className={styles.panel}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>DESTINATION</span>
          <input
            type="text"
            className={styles.textInput}
            placeholder="Where are you going?"
            value={searchState.destination}
            onMouseDown={closePopover}
            onFocus={closePopover}
            onChange={(e) => onUpdateSearch("destination", e.target.value)}
          />
          <small>City, hotel or landmark</small>
        </label>

        <button
          type="button"
          className={[
            styles.field,
            styles.fieldButton,
            openPopover === "dates" ? styles.fieldActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-expanded={openPopover === "dates"}
          onClick={() =>
            setOpenPopover((prev) => (prev === "dates" ? null : "dates"))
          }
        >
          <span className={styles.fieldLabel}>CHECK-IN — CHECK-OUT</span>
          <div className={styles.dateValues}>
            <strong>{formatDisplayDate(searchState.checkIn)}</strong>
            <em className={styles.dateArrow} aria-hidden="true">
              →
            </em>
            <strong>{formatDisplayDate(searchState.checkOut)}</strong>
          </div>
          <small>
            {nights > 0
              ? `${nights} night${nights === 1 ? "" : "s"} · Click to change dates`
              : "Select your stay dates"}
          </small>
        </button>

        <button
          type="button"
          className={[
            styles.field,
            styles.fieldButton,
            openPopover === "guests" ? styles.fieldActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-expanded={openPopover === "guests"}
          onClick={() =>
            setOpenPopover((prev) => (prev === "guests" ? null : "guests"))
          }
        >
          <span className={styles.fieldLabel}>GUESTS &amp; ROOMS</span>
          <strong>
            {totalGuests} Guest{totalGuests === 1 ? "" : "s"} ·{" "}
            {searchState.occupancy.rooms} Room
            {searchState.occupancy.rooms === 1 ? "" : "s"}
          </strong>
          <small>Choose guests and rooms</small>
        </button>

        <button
          type="button"
          className={styles.searchBtn}
          onClick={() => {
            closePopover();
            onSearch();
          }}
        >
          <Search size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>Search stays</span>
        </button>

        <DateRangePopover
          isOpen={openPopover === "dates"}
          selectionMode="range"
          title="Select your check-in and check-out dates"
          subtitle="Choose a start date and an end date to see your stay length."
          departureDate={searchState.checkIn}
          returnDate={searchState.checkOut}
          onSelectRange={(checkIn, checkOut) => {
            onUpdateSearch("checkIn", checkIn);
            onUpdateSearch("checkOut", checkOut);
          }}
          onClose={closePopover}
        />

        <GuestsRoomsPopover
          isOpen={openPopover === "guests"}
          occupancy={searchState.occupancy}
          onChangeOccupancy={(next) => onUpdateSearch("occupancy", next)}
          onClose={closePopover}
        />
      </div>

      <div className={styles.quickMeta}>
        <span className={styles.metaItem}>
          <Check size={12} strokeWidth={2.5} className={styles.metaCheck} />
          Free cancellation options
        </span>
        <span className={styles.metaItem}>
          <Check size={12} strokeWidth={2.5} className={styles.metaCheck} />
          No hidden fees
        </span>
        <span className={styles.metaItem}>
          <Check size={12} strokeWidth={2.5} className={styles.metaCheck} />
          Secure reservations
        </span>
      </div>
    </section>
  );
}
