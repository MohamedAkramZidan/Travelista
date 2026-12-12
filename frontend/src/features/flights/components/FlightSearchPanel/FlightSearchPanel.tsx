import { useCallback, useRef, useState } from "react";
import { ArrowLeftRight, Check, Search } from "lucide-react";
import { DateRangePopover, TravelerClassPopover } from "../../../../components/ui";
import { useDismissable } from "../../../../hooks/useDismissable";
import {
  TRIP_TYPES,
  type FlightSearchPanelProps,
  type TripType,
} from "../../types/flights.types";
import styles from "./FlightSearchPanel.module.css";

const TRIP_LABELS: Record<TripType, string> = {
  "round-trip": "Round trip",
  "one-way": "One way",
  "multi-city": "Multi-city",
};

function formatDisplayDate(dateStr: string | null): string {
  if (!dateStr) return "Select date";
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

export function FlightSearchPanel({
  airports,
  searchState,
  onUpdateSearch,
  onSwapAirports,
  onSearch,
}: FlightSearchPanelProps) {
  const [openPopover, setOpenPopover] = useState<
    "dates" | "travelers" | null
  >(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const closePopover = useCallback(() => setOpenPopover(null), []);
  useDismissable(panelRef, openPopover !== null, closePopover);

  const originAirport = airports.find(
    (a) => a.iata_code === searchState.origin
  );
  const destinationAirport = airports.find(
    (a) => a.iata_code === searchState.destination
  );

  const totalPassengers =
    searchState.travelers.adults +
    searchState.travelers.children +
    searchState.travelers.infants;

  const travelerParts: string[] = [];
  if (searchState.travelers.adults > 0) {
    travelerParts.push(
      `${searchState.travelers.adults} ${
        searchState.travelers.adults === 1 ? "Adult" : "Adults"
      }`
    );
  }
  if (searchState.travelers.children > 0) {
    travelerParts.push(
      `${searchState.travelers.children} ${
        searchState.travelers.children === 1 ? "Child" : "Children"
      }`
    );
  }
  if (searchState.travelers.infants > 0) {
    travelerParts.push(
      `${searchState.travelers.infants} ${
        searchState.travelers.infants === 1 ? "Infant" : "Infants"
      }`
    );
  }

  const nights = getNightsCount(
    searchState.departureDate,
    searchState.returnDate
  );

  return (
    <section
      ref={panelRef}
      className={[
        styles.panel,
        openPopover !== null ? styles.panelOpen : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Flight search"
    >
      <div className={styles.tabs}>
        {TRIP_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            className={[
              styles.tripTab,
              searchState.tripType === type ? styles.tripTabActive : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onUpdateSearch("tripType", type)}
          >
            {TRIP_LABELS[type]}
          </button>
        ))}

        <label className={styles.direct}>
          <input
            type="checkbox"
            checked={searchState.directOnly}
            onChange={(e) => onUpdateSearch("directOnly", e.target.checked)}
          />
          <span>Direct flights only</span>
        </label>
      </div>

      <div className={styles.fields}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>FROM</span>
          <select
            className={styles.selectControl}
            value={searchState.origin}
            onMouseDown={closePopover}
            onFocus={closePopover}
            onChange={(e) => onUpdateSearch("origin", e.target.value)}
          >
            {airports.map((airport) => (
              <option key={airport.iata_code} value={airport.iata_code}>
                {airport.city} ({airport.iata_code})
              </option>
            ))}
          </select>
          <small>{originAirport?.name ?? "Select departure airport"}</small>
        </label>

        <button
          type="button"
          className={styles.swapBtn}
          aria-label="Swap origin and destination"
          onClick={() => {
            closePopover();
            onSwapAirports();
          }}
        >
          <ArrowLeftRight size={14} strokeWidth={2.2} />
        </button>

        <label className={styles.field}>
          <span className={styles.fieldLabel}>TO</span>
          <select
            className={styles.selectControl}
            value={searchState.destination}
            onMouseDown={closePopover}
            onFocus={closePopover}
            onChange={(e) => onUpdateSearch("destination", e.target.value)}
          >
            {airports.map((airport) => (
              <option key={airport.iata_code} value={airport.iata_code}>
                {airport.city} ({airport.iata_code})
              </option>
            ))}
          </select>
          <small>
            {destinationAirport?.name ?? "Select destination airport"}
          </small>
        </label>

        <button
          type="button"
          className={`${styles.field} ${styles.fieldButton}`}
          aria-expanded={openPopover === "dates"}
          onClick={() =>
            setOpenPopover((prev) => (prev === "dates" ? null : "dates"))
          }
        >
          <span className={styles.fieldLabel}>
            {searchState.tripType === "one-way"
              ? "DEPARTURE"
              : "DEPARTURE — RETURN"}
          </span>
          <div className={styles.dateValues}>
            <strong>{formatDisplayDate(searchState.departureDate)}</strong>
            {searchState.tripType !== "one-way" ? (
              <>
                <span aria-hidden="true">→</span>
                <strong>{formatDisplayDate(searchState.returnDate)}</strong>
              </>
            ) : null}
          </div>
          <small>
            {searchState.tripType === "one-way"
              ? "One way · Select your departure"
              : nights > 0
                ? `${nights} nights · Round trip`
                : "Select your travel dates"}
          </small>
        </button>

        <button
          type="button"
          className={`${styles.field} ${styles.fieldButton}`}
          aria-expanded={openPopover === "travelers"}
          onClick={() =>
            setOpenPopover((prev) =>
              prev === "travelers" ? null : "travelers"
            )
          }
        >
          <span className={styles.fieldLabel}>TRAVELLERS &amp; CLASS</span>
          <strong>
            {travelerParts.join(", ")} · {searchState.cabinClass}
          </strong>
          <small>
            {totalPassengers} passenger{totalPassengers === 1 ? "" : "s"} ·
            Cabin class
          </small>
        </button>

        <button
          type="button"
          className={styles.searchBtn}
          onClick={() => {
            setOpenPopover(null);
            onSearch();
          }}
        >
          <Search size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>Search flights</span>
        </button>
      </div>

      <DateRangePopover
        isOpen={openPopover === "dates"}
        selectionMode={searchState.tripType === "one-way" ? "single" : "range"}
        departureDate={searchState.departureDate}
        returnDate={searchState.returnDate}
        onSelectRange={(departure, ret) => {
          onUpdateSearch("departureDate", departure);
          onUpdateSearch("returnDate", ret);
        }}
        onClose={() => setOpenPopover(null)}
      />

      <TravelerClassPopover
        isOpen={openPopover === "travelers"}
        travelers={searchState.travelers}
        cabinClass={searchState.cabinClass}
        onChangeTravelers={(next) => onUpdateSearch("travelers", next)}
        onChangeCabin={(next) => onUpdateSearch("cabinClass", next)}
        onClose={() => setOpenPopover(null)}
      />

      <div className={styles.foot}>
        <span className={styles.footItem}>
          <Check size={12} strokeWidth={2.5} className={styles.footCheck} />
          Compare total fares
        </span>
        <span className={styles.footItem}>
          <Check size={12} strokeWidth={2.5} className={styles.footCheck} />
          Clear baggage details
        </span>
        <span className={styles.footItem}>
          <Check size={12} strokeWidth={2.5} className={styles.footCheck} />
          Choose your seats where available
        </span>
      </div>
    </section>
  );
}
