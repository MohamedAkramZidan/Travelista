import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ISODateString } from "../../../types/common";
import styles from "./DateRangePopover.module.css";

export interface DateRangePopoverProps {
  isOpen: boolean;
  selectionMode?: "range" | "single";
  departureDate: ISODateString;
  returnDate: ISODateString | null;
  title?: string;
  subtitle?: string;
  onSelectRange: (
    departureDate: ISODateString,
    returnDate: ISODateString | null
  ) => void;
  onClose: () => void;
  className?: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

function parseISODate(dateStr: string | null): Date | null {
  if (!dateStr) return null;
  const parsed = new Date(`${dateStr}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toISODate(date: Date): ISODateString {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function isSameDay(a: Date | null, b: Date | null): boolean {
  return Boolean(a && b && a.getTime() === b.getTime());
}

export function DateRangePopover({
  isOpen,
  selectionMode = "range",
  departureDate,
  returnDate,
  title = "Select your travel dates",
  subtitle,
  onSelectRange,
  onClose,
  className,
}: DateRangePopoverProps) {
  const initialDate = parseISODate(departureDate) ?? new Date(2026, 11, 1);
  const [viewMonth, setViewMonth] = useState(
    () => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
  );
  const [draftStart, setDraftStart] = useState<Date | null>(() =>
    parseISODate(departureDate)
  );
  const [draftEnd, setDraftEnd] = useState<Date | null>(() =>
    selectionMode === "single" ? null : parseISODate(returnDate)
  );

  if (!isOpen) return null;

  const minSelectable = new Date(2026, 11, 8);
  const nextMonth = new Date(
    viewMonth.getFullYear(),
    viewMonth.getMonth() + 1,
    1
  );

  function handleDayClick(day: Date) {
    if (selectionMode === "single") {
      setDraftStart(day);
      setDraftEnd(null);
      onSelectRange(toISODate(day), null);
      return;
    }

    if (!draftStart || draftEnd || day <= draftStart) {
      setDraftStart(day);
      setDraftEnd(null);
      return;
    }

    setDraftEnd(day);
    onSelectRange(toISODate(draftStart), toISODate(day));
  }

  function renderMonth(monthDate: Date) {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const blanks = Array.from({ length: offset }, (_, idx) => (
      <span key={`blank-${year}-${month}-${idx}`} />
    ));

    const dayButtons = Array.from({ length: daysInMonth }, (_, idx) => {
      const dayNumber = idx + 1;
      const cellDate = new Date(year, month, dayNumber);
      const isSelected =
        isSameDay(cellDate, draftStart) || isSameDay(cellDate, draftEnd);
      const isInRange =
        selectionMode === "range" &&
        Boolean(
          draftStart &&
            draftEnd &&
            cellDate > draftStart &&
            cellDate < draftEnd
        );
      const isStart =
        selectionMode === "range" &&
        isSameDay(cellDate, draftStart) &&
        Boolean(draftEnd);
      const isEnd =
        selectionMode === "range" && isSameDay(cellDate, draftEnd);

      const classes = [
        styles.day,
        isInRange ? styles.inRange : "",
        isStart ? styles.rangeStart : "",
        isEnd ? styles.rangeEnd : "",
        isSelected ? styles.selected : "",
      ]
        .filter(Boolean)
        .join(" ");

      return (
        <button
          key={toISODate(cellDate)}
          type="button"
          className={classes}
          disabled={cellDate < minSelectable}
          onClick={() => handleDayClick(cellDate)}
        >
          {dayNumber}
        </button>
      );
    });

    return (
      <section key={`${year}-${month}`}>
        <div className={styles.monthTitle}>
          {MONTH_NAMES[month]} {year}
        </div>
        <div className={styles.weekdays}>
          {WEEKDAYS.map((dayName) => (
            <span key={dayName}>{dayName}</span>
          ))}
        </div>
        <div className={styles.days}>
          {blanks}
          {dayButtons}
        </div>
      </section>
    );
  }

  const nights =
    draftStart && draftEnd
      ? Math.round((draftEnd.getTime() - draftStart.getTime()) / 86400000)
      : 0;

  const canConfirm =
    selectionMode === "single"
      ? Boolean(draftStart)
      : Boolean(draftStart && draftEnd);

  return (
    <div
      className={[styles.popover, className ?? ""].filter(Boolean).join(" ")}
      role="dialog"
      aria-label="Select your travel dates"
    >
      <div className={styles.top}>
        <div>
          <strong>{title}</strong>
          <small>
            {subtitle ??
              (selectionMode === "single"
                ? "Choose your departure date"
                : "Choose a departure date, then a return date")}
          </small>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.navBtn}
            aria-label="Previous month"
            onClick={() =>
              setViewMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
              )
            }
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className={styles.navBtn}
            aria-label="Next month"
            onClick={() =>
              setViewMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
              )
            }
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className={styles.months}>
        {renderMonth(viewMonth)}
        {renderMonth(nextMonth)}
      </div>

      <div className={styles.bottom}>
        <div className={styles.hint}>
          {selectionMode === "single" && draftStart ? (
            <>
              Departure: <strong>{formatShortDate(draftStart)}</strong>
            </>
          ) : draftStart && draftEnd ? (
            <>
              <strong>{formatShortDate(draftStart)}</strong> —{" "}
              <strong>{formatShortDate(draftEnd)}</strong> · {nights} nights
            </>
          ) : draftStart ? (
            <>
              Departure: <strong>{formatShortDate(draftStart)}</strong> · Now
              choose your return
            </>
          ) : (
            "Choose your departure date"
          )}
        </div>
        <button
          type="button"
          className={styles.doneBtn}
          disabled={!canConfirm}
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </div>
  );
}
