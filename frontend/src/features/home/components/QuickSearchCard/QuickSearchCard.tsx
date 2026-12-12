import { useCallback, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  Plane,
  Search,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  DateRangePopover,
  GuestsRoomsPopover,
  TravelerClassPopover,
} from "../../../../components/ui";
import { useDismissable } from "../../../../hooks/useDismissable";
import { ROUTES } from "../../../../router/routes";
import type { QuickSearchCardProps } from "../../types/home.types";
import styles from "./QuickSearchCard.module.css";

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

export function QuickSearchCard({
  airports,
  mode,
  onModeChange,
  flightQuery,
  stayQuery,
  onFlightQueryChange,
  onStayQueryChange,
  onSwapAirports,
  onSearch,
}: QuickSearchCardProps) {
  const [openPopover, setOpenPopover] = useState<
    "flight-dates" | "flight-travelers" | "stay-dates" | "stay-guests" | null
  >(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const closePopover = useCallback(() => setOpenPopover(null), []);
  useDismissable(cardRef, openPopover !== null, closePopover);

  const advancedTarget = mode === "flights" ? ROUTES.FLIGHTS : ROUTES.HOTELS;

  const totalPassengers =
    flightQuery.travelers.adults +
    flightQuery.travelers.children +
    flightQuery.travelers.infants;

  const travelerParts: string[] = [];
  if (flightQuery.travelers.adults > 0) {
    travelerParts.push(
      `${flightQuery.travelers.adults} ${
        flightQuery.travelers.adults === 1 ? "Adult" : "Adults"
      }`
    );
  }
  if (flightQuery.travelers.children > 0) {
    travelerParts.push(
      `${flightQuery.travelers.children} ${
        flightQuery.travelers.children === 1 ? "Child" : "Children"
      }`
    );
  }
  if (flightQuery.travelers.infants > 0) {
    travelerParts.push(
      `${flightQuery.travelers.infants} ${
        flightQuery.travelers.infants === 1 ? "Infant" : "Infants"
      }`
    );
  }

  const flightNights = getNightsCount(
    flightQuery.departureDate,
    flightQuery.returnDate
  );

  const stayNights = getNightsCount(stayQuery.checkIn, stayQuery.checkOut);
  const totalStayGuests =
    stayQuery.occupancy.adults + stayQuery.occupancy.children;

  return (
    <section
      className={[
        styles.section,
        openPopover !== null ? styles.sectionOpen : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Quick trip search"
    >
      <div ref={cardRef} className={styles.card}>
        <div className={styles.tabs} role="tablist" aria-label="Search type">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "flights"}
            className={[
              styles.tab,
              mode === "flights" ? styles.tabActive : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => {
              setOpenPopover(null);
              onModeChange("flights");
            }}
          >
            <Plane size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>Flights</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "stays"}
            className={[styles.tab, mode === "stays" ? styles.tabActive : ""]
              .filter(Boolean)
              .join(" ")}
            onClick={() => {
              setOpenPopover(null);
              onModeChange("stays");
            }}
          >
            <Calendar size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>Stays</span>
          </button>

          <div className={styles.hint}>
            One place. Every part of the journey.
          </div>
        </div>

        {mode === "flights" ? (
          <>
            <div className={styles.fieldsFlights}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>FROM</span>
                <select
                  className={styles.fieldControl}
                  value={flightQuery.origin}
                  onMouseDown={closePopover}
                  onFocus={closePopover}
                  onChange={(e) =>
                    onFlightQueryChange("origin", e.target.value)
                  }
                >
                  {airports.map((airport) => (
                    <option key={airport.iata_code} value={airport.iata_code}>
                      {airport.city} ({airport.iata_code})
                    </option>
                  ))}
                </select>
                <span className={styles.fieldSub}>
                  Choose departure airport
                </span>
              </label>

              <button
                type="button"
                className={styles.swapBtn}
                onClick={() => {
                  closePopover();
                  onSwapAirports();
                }}
                aria-label="Swap departure and destination airports"
              >
                <ArrowLeftRight size={14} strokeWidth={2.2} />
              </button>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>TO</span>
                <select
                  className={styles.fieldControl}
                  value={flightQuery.destination}
                  onMouseDown={closePopover}
                  onFocus={closePopover}
                  onChange={(e) =>
                    onFlightQueryChange("destination", e.target.value)
                  }
                >
                  <option value="">Where to?</option>
                  {airports.map((airport) => (
                    <option key={airport.iata_code} value={airport.iata_code}>
                      {airport.city} ({airport.iata_code})
                    </option>
                  ))}
                </select>
                <span className={styles.fieldSub}>
                  Destination city or airport
                </span>
              </label>

              <button
                type="button"
                className={`${styles.field} ${styles.fieldButton}`}
                aria-expanded={openPopover === "flight-dates"}
                onClick={() =>
                  setOpenPopover((prev) =>
                    prev === "flight-dates" ? null : "flight-dates"
                  )
                }
              >
                <span className={styles.fieldLabel}>DEPARTURE — RETURN</span>
                <div className={styles.dateValues}>
                  <strong>{formatDisplayDate(flightQuery.departureDate)}</strong>
                  <span aria-hidden="true">→</span>
                  <strong>{formatDisplayDate(flightQuery.returnDate)}</strong>
                </div>
                <span className={styles.fieldSub}>
                  {flightNights > 0
                    ? `${flightNights} nights · Round trip`
                    : "Select your travel dates"}
                </span>
              </button>

              <button
                type="button"
                className={`${styles.field} ${styles.fieldButton}`}
                aria-expanded={openPopover === "flight-travelers"}
                onClick={() =>
                  setOpenPopover((prev) =>
                    prev === "flight-travelers" ? null : "flight-travelers"
                  )
                }
              >
                <span className={styles.fieldLabel}>TRAVELLERS &amp; CLASS</span>
                <strong>
                  {travelerParts.join(", ")} · {flightQuery.cabinClass}
                </strong>
                <span className={styles.fieldSub}>
                  {totalPassengers} passenger
                  {totalPassengers === 1 ? "" : "s"} · Cabin class
                </span>
              </button>

              <button
                type="button"
                className={styles.searchBtn}
                onClick={() => {
                  setOpenPopover(null);
                  onSearch();
                }}
              >
                <Search size={17} strokeWidth={2.2} aria-hidden="true" />
                <span>Search</span>
              </button>
            </div>

            <DateRangePopover
              isOpen={openPopover === "flight-dates"}
              selectionMode="range"
              departureDate={flightQuery.departureDate}
              returnDate={flightQuery.returnDate}
              onSelectRange={(departure, ret) => {
                onFlightQueryChange("departureDate", departure);
                onFlightQueryChange("returnDate", ret);
              }}
              onClose={() => setOpenPopover(null)}
            />

            <TravelerClassPopover
              isOpen={openPopover === "flight-travelers"}
              travelers={flightQuery.travelers}
              cabinClass={flightQuery.cabinClass}
              onChangeTravelers={(next) =>
                onFlightQueryChange("travelers", next)
              }
              onChangeCabin={(next) => onFlightQueryChange("cabinClass", next)}
              onClose={() => setOpenPopover(null)}
            />
          </>
        ) : (
          <>
            <div className={styles.fieldsStays}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>DESTINATION</span>
                <input
                  type="text"
                  className={styles.fieldControl}
                  placeholder="City, neighbourhood, or hotel"
                  value={stayQuery.destination}
                  onMouseDown={closePopover}
                  onFocus={closePopover}
                  onChange={(e) =>
                    onStayQueryChange("destination", e.target.value)
                  }
                />
                <span className={styles.fieldSub}>Where are you staying?</span>
              </label>

              <button
                type="button"
                className={`${styles.field} ${styles.fieldButton}`}
                aria-expanded={openPopover === "stay-dates"}
                onClick={() =>
                  setOpenPopover((prev) =>
                    prev === "stay-dates" ? null : "stay-dates"
                  )
                }
              >
                <span className={styles.fieldLabel}>CHECK-IN — CHECK-OUT</span>
                <div className={styles.dateValues}>
                  <strong>{formatDisplayDate(stayQuery.checkIn)}</strong>
                  <span aria-hidden="true">→</span>
                  <strong>{formatDisplayDate(stayQuery.checkOut)}</strong>
                </div>
                <span className={styles.fieldSub}>
                  {stayNights > 0
                    ? `${stayNights} night${stayNights === 1 ? "" : "s"} · Stay`
                    : "Select your stay dates"}
                </span>
              </button>

              <button
                type="button"
                className={`${styles.field} ${styles.fieldButton}`}
                aria-expanded={openPopover === "stay-guests"}
                onClick={() =>
                  setOpenPopover((prev) =>
                    prev === "stay-guests" ? null : "stay-guests"
                  )
                }
              >
                <span className={styles.fieldLabel}>GUESTS &amp; ROOMS</span>
                <strong>
                  {totalStayGuests} Guest{totalStayGuests === 1 ? "" : "s"} ·{" "}
                  {stayQuery.occupancy.rooms} Room
                  {stayQuery.occupancy.rooms === 1 ? "" : "s"}
                </strong>
                <span className={styles.fieldSub}>
                  {stayQuery.occupancy.adults} Adult
                  {stayQuery.occupancy.adults === 1 ? "" : "s"}
                  {stayQuery.occupancy.children > 0
                    ? `, ${stayQuery.occupancy.children} Child${
                        stayQuery.occupancy.children === 1 ? "" : "ren"
                      }`
                    : ""}
                </span>
              </button>

              <button
                type="button"
                className={styles.searchBtn}
                onClick={() => {
                  setOpenPopover(null);
                  onSearch();
                }}
              >
                <Search size={17} strokeWidth={2.2} aria-hidden="true" />
                <span>Search</span>
              </button>
            </div>

            <DateRangePopover
              isOpen={openPopover === "stay-dates"}
              selectionMode="range"
              title="Select your stay dates"
              subtitle="Choose a check-in date, then a check-out date"
              departureDate={stayQuery.checkIn}
              returnDate={stayQuery.checkOut}
              onSelectRange={(checkIn, checkOut) => {
                onStayQueryChange("checkIn", checkIn);
                onStayQueryChange("checkOut", checkOut);
              }}
              onClose={() => setOpenPopover(null)}
            />

            <GuestsRoomsPopover
              isOpen={openPopover === "stay-guests"}
              occupancy={stayQuery.occupancy}
              onChangeOccupancy={(next) =>
                onStayQueryChange("occupancy", next)
              }
              onClose={() => setOpenPopover(null)}
            />
          </>
        )}

        <div className={styles.foot}>
          <span className={styles.footNote}>
            <b className={styles.footDot} aria-hidden="true" />
            Flexible dates? Find the best time to travel.
          </span>
          <Link to={advancedTarget} className={styles.advancedLink}>
            <span>Advanced search</span>
            <ArrowUpRight size={12} strokeWidth={2.3} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
