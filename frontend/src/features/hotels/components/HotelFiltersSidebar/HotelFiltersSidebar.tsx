import { ChevronDown } from "lucide-react";
import {
  HOTEL_FACILITIES,
  PROPERTY_TYPES,
  type HotelFiltersSidebarProps,
} from "../../types/hotels.types";
import styles from "./HotelFiltersSidebar.module.css";

const STAR_OPTIONS = [5, 4, 3] as const;

function toggleItem<T>(list: readonly T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((entry) => entry !== item)
    : [...list, item];
}

export function HotelFiltersSidebar({
  filters,
  starCounts,
  propertyTypeCounts,
  onChangeFilters,
  onClearAll,
}: HotelFiltersSidebarProps) {
  return (
    <aside className={styles.filters} aria-label="Filter stays">
      <div className={styles.heading}>
        <strong>Filters</strong>
        <button type="button" className={styles.clearBtn} onClick={onClearAll}>
          Clear all
        </button>
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Your budget</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        <input
          type="range"
          min={40}
          max={500}
          step={10}
          value={filters.maxBudgetPerNight}
          className={styles.rangeInput}
          aria-label="Maximum budget per night"
          onChange={(e) =>
            onChangeFilters({
              ...filters,
              maxBudgetPerNight: Number(e.target.value),
            })
          }
        />
        <div className={styles.rangeLabels}>
          <span>$40</span>
          <strong>
            {filters.maxBudgetPerNight >= 500
              ? "$500+ / night"
              : `Up to $${filters.maxBudgetPerNight} / night`}
          </strong>
        </div>
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Star rating</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        {STAR_OPTIONS.map((stars) => (
          <div key={stars} className={styles.checkRow}>
            <label>
              <input
                type="checkbox"
                checked={filters.starRatings.includes(stars)}
                onChange={() =>
                  onChangeFilters({
                    ...filters,
                    starRatings: toggleItem(filters.starRatings, stars),
                  })
                }
              />
              {stars} stars
            </label>
            <small>{starCounts[stars] ?? 0}</small>
          </div>
        ))}
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Property type</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        {PROPERTY_TYPES.map((type) => (
          <div key={type} className={styles.checkRow}>
            <label>
              <input
                type="checkbox"
                checked={filters.propertyTypes.includes(type)}
                onChange={() =>
                  onChangeFilters({
                    ...filters,
                    propertyTypes: toggleItem(filters.propertyTypes, type),
                  })
                }
              />
              {type}
            </label>
            <small>{propertyTypeCounts[type] ?? 0}</small>
          </div>
        ))}
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Popular facilities</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        {HOTEL_FACILITIES.map((facility) => (
          <div key={facility} className={styles.checkRow}>
            <label>
              <input
                type="checkbox"
                checked={filters.facilities.includes(facility)}
                onChange={() =>
                  onChangeFilters({
                    ...filters,
                    facilities: toggleItem(filters.facilities, facility),
                  })
                }
              />
              {facility}
            </label>
          </div>
        ))}
      </div>
    </aside>
  );
}
