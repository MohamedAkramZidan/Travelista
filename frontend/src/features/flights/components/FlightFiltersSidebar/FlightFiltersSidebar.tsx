import { ChevronDown } from "lucide-react";
import type {
  DepartureTimeWindow,
  FlightFiltersSidebarProps,
} from "../../types/flights.types";
import styles from "./FlightFiltersSidebar.module.css";

const TIME_WINDOWS: readonly {
  id: DepartureTimeWindow;
  label: string;
  range: string;
}[] = [
  { id: "early-morning", label: "Early morning", range: "05–09" },
  { id: "morning", label: "Morning", range: "09–12" },
  { id: "afternoon", label: "Afternoon", range: "12–18" },
  { id: "evening", label: "Evening", range: "18–00" },
];

function toggleItem<T>(list: readonly T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((entry) => entry !== item)
    : [...list, item];
}

export function FlightFiltersSidebar({
  filters,
  availableAirlines,
  stopCounts,
  onChangeFilters,
  onReset,
}: FlightFiltersSidebarProps) {
  return (
    <aside className={styles.filters} aria-label="Filter flights">
      <div className={styles.heading}>
        <strong>Filter flights</strong>
        <button type="button" className={styles.resetBtn} onClick={onReset}>
          Reset
        </button>
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Price per passenger</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        <input
          type="range"
          min={100}
          max={900}
          step={10}
          value={filters.maxPrice}
          className={styles.rangeInput}
          aria-label="Maximum price per passenger"
          onChange={(e) =>
            onChangeFilters({
              ...filters,
              maxPrice: Number(e.target.value),
            })
          }
        />
        <div className={styles.rangeLabels}>
          <span>$100</span>
          <strong>
            {filters.maxPrice >= 900 ? "$900+" : `Up to $${filters.maxPrice}`}
          </strong>
        </div>
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Stops</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        <div className={styles.checkRow}>
          <label>
            <input
              type="checkbox"
              checked={filters.stops.includes(0)}
              onChange={() =>
                onChangeFilters({
                  ...filters,
                  stops: toggleItem(filters.stops, 0),
                })
              }
            />
            Nonstop
          </label>
          <small>{stopCounts.nonstop}</small>
        </div>
        <div className={styles.checkRow}>
          <label>
            <input
              type="checkbox"
              checked={filters.stops.includes(1)}
              onChange={() =>
                onChangeFilters({
                  ...filters,
                  stops: toggleItem(filters.stops, 1),
                })
              }
            />
            1 stop
          </label>
          <small>{stopCounts.oneStop}</small>
        </div>
        <div className={styles.checkRow}>
          <label>
            <input
              type="checkbox"
              checked={filters.stops.includes(2)}
              onChange={() =>
                onChangeFilters({
                  ...filters,
                  stops: toggleItem(filters.stops, 2),
                })
              }
            />
            2+ stops
          </label>
          <small>{stopCounts.twoPlusStops}</small>
        </div>
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Departure time</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        {TIME_WINDOWS.map((win) => (
          <div key={win.id} className={styles.checkRow}>
            <label>
              <input
                type="checkbox"
                checked={filters.departureWindows.includes(win.id)}
                onChange={() =>
                  onChangeFilters({
                    ...filters,
                    departureWindows: toggleItem(
                      filters.departureWindows,
                      win.id
                    ),
                  })
                }
              />
              {win.label}
            </label>
            <small>{win.range}</small>
          </div>
        ))}
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Airlines</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        {availableAirlines.map((airline) => (
          <div key={airline.name} className={styles.checkRow}>
            <label>
              <input
                type="checkbox"
                checked={filters.airlines.includes(airline.name)}
                onChange={() =>
                  onChangeFilters({
                    ...filters,
                    airlines: toggleItem(filters.airlines, airline.name),
                  })
                }
              />
              {airline.name}
            </label>
            <small>{airline.count}</small>
          </div>
        ))}
      </div>

      <div className={styles.group}>
        <div className={styles.title}>
          <span>Baggage</span>
          <ChevronDown size={14} className={styles.titleIcon} />
        </div>
        <div className={styles.checkRow}>
          <label>
            <input
              type="checkbox"
              checked={filters.checkedBagIncluded}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  checkedBagIncluded: e.target.checked,
                })
              }
            />
            Checked bag included
          </label>
        </div>
        <div className={styles.checkRow}>
          <label>
            <input
              type="checkbox"
              checked={filters.cabinBagIncluded}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  cabinBagIncluded: e.target.checked,
                })
              }
            />
            Cabin bag included
          </label>
        </div>
      </div>
    </aside>
  );
}
