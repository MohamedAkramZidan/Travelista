import { ArrowUpRight } from "lucide-react";
import type {
  HotelResultsListProps,
  HotelSortOption,
} from "../../types/hotels.types";
import { HotelResultCard } from "../HotelResultCard/HotelResultCard";
import styles from "./HotelResultsList.module.css";

export function HotelResultsList({
  hotels,
  destinationLabel,
  dateSummary,
  occupancySummary,
  nights,
  adults,
  sortBy,
  onChangeSort,
  onViewRooms,
  onExploreFilters,
}: HotelResultsListProps) {
  return (
    <div>
      <div className={styles.head}>
        <div>
          <h2>Stays in {destinationLabel}</h2>
          <p>
            {hotels.length} propert{hotels.length === 1 ? "y" : "ies"} found ·{" "}
            {dateSummary} · {occupancySummary}
          </p>
        </div>

        <label className={styles.sortWrap}>
          <span>Sort by:</span>
          <select
            className={styles.sortSelect}
            value={sortBy}
            onChange={(e) => onChangeSort(e.target.value as HotelSortOption)}
          >
            <option value="top-picks">Our top picks</option>
            <option value="price-asc">Lowest price</option>
            <option value="price-desc">Highest price</option>
            <option value="rating-desc">Top reviewed</option>
          </select>
        </label>
      </div>

      {hotels.length === 0 ? (
        <div className={styles.empty}>
          <h3>No stays match these filters</h3>
          <p>
            Try adjusting your nightly budget, star rating, property type, or
            facilities to see more properties.
          </p>
        </div>
      ) : (
        hotels.map((hotel) => (
          <HotelResultCard
            key={hotel.hotel_id}
            hotel={hotel}
            nights={nights}
            adults={adults}
            onViewRooms={onViewRooms}
          />
        ))
      )}

      <div className={styles.featured}>
        <div>
          <strong>Looking for something specific?</strong>
          <p>
            Use filters to narrow down stays by price, facilities, rating and
            more.
          </p>
        </div>
        <button
          type="button"
          className={styles.exploreBtn}
          onClick={onExploreFilters}
        >
          <span>Explore all filters</span>
          <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
