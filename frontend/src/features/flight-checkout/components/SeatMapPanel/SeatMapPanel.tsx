import { Fragment } from "react";
import type {
  SeatMapItem,
  SeatMapPanelProps,
} from "../../types/flightCheckout.types";
import styles from "./SeatMapPanel.module.css";

function getSeatClass(
  seat: SeatMapItem,
  isSelected: boolean,
  isSuiteCabin: boolean
): string {
  const classes = [styles.seat];

  if (seat.status === "occupied") {
    classes.push(styles.occupied);
  } else if (seat.status === "blocked") {
    classes.push(styles.blocked);
  } else {
    classes.push(styles.available);
    if (seat.tier === "extra" || seat.tier === "suite") {
      classes.push(styles.extra);
    } else if (seat.tier === "legroom") {
      classes.push(styles.legroom);
    }
  }

  if (isSelected) {
    classes.push(styles.selected);
  }
  if (isSuiteCabin) {
    classes.push(styles.suite);
  }

  return classes.join(" ");
}

export function SeatMapPanel({
  cabinConfig,
  activeSegment,
  seats,
  segmentSelections,
  onToggleSeat,
}: SeatMapPanelProps) {
  const gridTemplateColumns = `26px ${cabinConfig.groups
    .map((group) => `repeat(${group.length}, minmax(28px, 1fr))`)
    .join(" 15px ")}`;

  const segmentTotal = segmentSelections.reduce(
    (sum, entry) => sum + entry.price,
    0
  );

  const selectionSummary = segmentSelections
    .map((entry) => `${entry.seat_number} · ${entry.travelerLabel}`)
    .join(" · ");

  return (
    <div className={styles.panel}>
      <div className={styles.mapHead}>
        <div>
          <h2>{cabinConfig.label} cabin · Seat map</h2>
          <p className={styles.muted}>
            Cabin layout {cabinConfig.layoutLabel} · {cabinConfig.rows} rows
            shown
          </p>
        </div>
        <span className={styles.pill}>{activeSegment.toUpperCase()}</span>
      </div>

      <div className={styles.mapShell}>
        <div className={styles.nose}>
          FRONT OF AIRCRAFT · {cabinConfig.label.toUpperCase()}
        </div>

        <div className={styles.seatGrid} style={{ gridTemplateColumns }}>
          {Array.from({ length: cabinConfig.rows }, (_, rowIdx) => {
            const rowNum = rowIdx + 1;
            return (
              <Fragment key={rowNum}>
                <span className={styles.rowNum}>{rowNum}</span>
                {cabinConfig.groups.map((group, groupIdx) => (
                  <Fragment key={`${rowNum}-${groupIdx}`}>
                    {group.map((col) => {
                      const seat = seats.find(
                        (s) => s.row === rowNum && s.column === col
                      );
                      if (!seat) return null;

                      const isSelected = segmentSelections.some(
                        (sel) => sel.flight_seat_id === seat.flight_seat_id
                      );

                      return (
                        <button
                          key={seat.flight_seat_id}
                          type="button"
                          disabled={seat.status !== "available"}
                          className={getSeatClass(
                            seat,
                            isSelected,
                            cabinConfig.cabin === "First"
                          )}
                          title={
                            seat.status === "available"
                              ? `${seat.seat_number} · $${seat.price}`
                              : seat.status
                          }
                          onClick={() => onToggleSeat(seat)}
                        >
                          {seat.seat_number}
                        </button>
                      );
                    })}
                    {groupIdx < cabinConfig.groups.length - 1 ? (
                      <span className={styles.aisle} aria-hidden="true" />
                    ) : null}
                  </Fragment>
                ))}
              </Fragment>
            );
          })}
        </div>

        <div className={styles.mapFoot}>REAR OF AIRCRAFT</div>
      </div>

      <div className={styles.legend}>
        <span>
          <i className={styles.swatch} />
          Available
        </span>
        <span>
          <i className={`${styles.swatch} ${styles.swatchSel}`} />
          Selected
        </span>
        <span>
          <i className={`${styles.swatch} ${styles.swatchOcc}`} />
          Occupied
        </span>
        <span>
          <i className={`${styles.swatch} ${styles.swatchBlk}`} />
          Blocked
        </span>
        <span>
          <i className={`${styles.swatch} ${styles.swatchExtra}`} />
          Extra legroom
        </span>
      </div>

      <div className={styles.categories}>
        {cabinConfig.categories.map((cat) => (
          <div key={cat.title} className={styles.cat}>
            <strong>{cat.title}</strong>
            <span>{cat.subtitle}</span>
            <b>{cat.priceLabel} / seat</b>
          </div>
        ))}
      </div>

      <div className={styles.selection}>
        <div>
          <strong>
            {segmentSelections.length > 0
              ? `${segmentSelections.length} seat${
                  segmentSelections.length === 1 ? "" : "s"
                } selected`
              : "No seats selected"}
          </strong>
          <p>
            {selectionSummary ||
              "Choose a seat or continue without selecting one."}
          </p>
        </div>
        <b>${segmentTotal.toFixed(2)}</b>
      </div>

      <div className={styles.note}>
        Seat layouts and prices are illustrative. In production, the map and
        seat inventory must come from the selected flight’s aircraft
        configuration and be queried independently for each segment.
      </div>
    </div>
  );
}
