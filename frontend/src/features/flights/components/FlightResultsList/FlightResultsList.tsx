import { ArrowUpRight } from "lucide-react";
import type {
  FlightResultsListProps,
  FlightSortOption,
  TripType,
} from "../../types/flights.types";
import { FlightResultCard } from "../FlightResultCard/FlightResultCard";
import styles from "./FlightResultsList.module.css";

export interface FlightResultsListExtendedProps extends FlightResultsListProps {
  tripType: TripType;
}

export function FlightResultsList({
  flights,
  destinationCity,
  dateSummary,
  travelerSummary,
  sortBy,
  tripType,
  onChangeSort,
  onSelectFlight,
  onEditSearch,
}: FlightResultsListExtendedProps) {
  return (
    <div>
      <div className={styles.head}>
        <div>
          <h2>Flights to {destinationCity}</h2>
          <p>
            {flights.length} flight{flights.length === 1 ? "" : "s"} found ·{" "}
            {dateSummary} · {travelerSummary}
          </p>
        </div>

        <label className={styles.sortWrap}>
          <span>Sort by:</span>
          <select
            className={styles.sortSelect}
            value={sortBy}
            onChange={(e) => onChangeSort(e.target.value as FlightSortOption)}
          >
            <option value="recommended">Recommended</option>
            <option value="price-asc">Lowest price</option>
            <option value="duration-asc">Shortest duration</option>
            <option value="departure-asc">Earliest departure</option>
          </select>
        </label>
      </div>

      {flights.length === 0 ? (
        <div className={styles.empty}>
          <h3>No flights match these filters</h3>
          <p>
            Try adjusting your maximum price, stop count, or airline filters to
            see more routes.
          </p>
        </div>
      ) : (
        flights.map((flight) => (
          <FlightResultCard
            key={flight.flight_id}
            flight={flight}
            tripType={tripType}
            onSelect={onSelectFlight}
          />
        ))
      )}

      <div className={styles.notice}>
        <div>
          <strong>Need a different route or date?</strong>
          <p>
            Adjust your search to compare more departure times and flight
            combinations.
          </p>
        </div>
        <button type="button" className={styles.editBtn} onClick={onEditSearch}>
          <span>Edit search</span>
          <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
