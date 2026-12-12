import type { SegmentCabinSelectorProps } from "../../types/flightCheckout.types";
import styles from "./SegmentCabinSelector.module.css";

export function SegmentCabinSelector({
  flight,
  tripType,
  activeSegment,
  activeCabin,
  aircraftName,
  cabinConfigs,
  onSelectSegment,
  onSelectCabin,
}: SegmentCabinSelectorProps) {
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <div>
          <h2>1. Choose a flight segment</h2>
          <p className={styles.muted}>
            Each segment has its own aircraft, seat map and availability.
          </p>
        </div>
        <span className={styles.aircraft}>{aircraftName} · illustrative</span>
      </div>

      <div className={styles.segmentTabs}>
        <button
          type="button"
          className={[
            styles.tabBtn,
            activeSegment === "outbound" ? styles.activeTab : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => onSelectSegment("outbound")}
        >
          Outbound
          <small>
            18 Dec · {flight.origin} → {flight.destination}
          </small>
        </button>

        {tripType !== "one-way" ? (
          <button
            type="button"
            className={[
              styles.tabBtn,
              activeSegment === "return" ? styles.activeTab : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onSelectSegment("return")}
          >
            Return
            <small>
              25 Dec · {flight.destination} → {flight.origin}
            </small>
          </button>
        ) : null}
      </div>

      <div className={styles.cabinSection}>
        <h2>2. Select your cabin</h2>
        <p className={styles.muted}>
          Only seats in the selected cabin are displayed.
        </p>

        <div className={styles.classTabs}>
          {cabinConfigs.map((cfg) => (
            <button
              key={cfg.cabin}
              type="button"
              className={[
                styles.tabBtn,
                styles.classTabBtn,
                activeCabin === cfg.cabin ? styles.activeTab : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelectCabin(cfg.cabin)}
            >
              {cfg.cabin === "First" ? "First Class" : cfg.cabin}
              <small>
                {cfg.cabin === "First"
                  ? "Private suites"
                  : `${cfg.layoutLabel} layout`}
              </small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
