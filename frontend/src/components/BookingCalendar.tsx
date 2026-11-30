import { useEffect, useMemo, useState } from "react";
import type { Booking } from "../types";

interface BookingCalendarProps {
  startDate: string;
  endDate: string;
  bookings: Booking[];
  onSelectRange: (start: string, end: string) => void;
}

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseBookingDate(value: string): Date {
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
  return new Date(hasTimezone ? value : `${value}Z`);
}

export default function BookingCalendar({ startDate, endDate, bookings, onSelectRange }: BookingCalendarProps) {
  const todayIso = toIsoDate(new Date());
  const [cursor, setCursor] = useState<Date>(() => {
    const base = startDate ? new Date(`${startDate}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  useEffect(() => {
    if (!startDate) return;
    const selected = new Date(`${startDate}T00:00:00`);
    if (!Number.isNaN(selected.getTime())) {
      setCursor(new Date(selected.getFullYear(), selected.getMonth(), 1));
    }
  }, [startDate]);

  const bookedRanges = useMemo(() => {
    const active = bookings.filter((item) => ["pending", "confirmed", "active"].includes(item.status));
    return active.flatMap((item) => {
      const start = parseBookingDate(item.start_at);
      const end = parseBookingDate(item.end_at);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];
      return [{ start: toIsoDate(start), end: toIsoDate(end) }];
    });
  }, [bookings]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const offset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(year, month, 1 - offset);
    const result: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i += 1) {
      const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      result.push({
        iso: toIsoDate(cellDate),
        day: cellDate.getDate(),
        inMonth: cellDate.getMonth() === month,
      });
    }
    return result;
  }, [cursor]);

  const monthLabel = cursor.toLocaleDateString("ro-RO", { month: "long", year: "numeric" });

  function handleDayClick(iso: string) {
    if (!startDate || (startDate && endDate && startDate !== endDate)) {
      onSelectRange(iso, iso);
      return;
    }
    const rangeStart = iso < startDate ? iso : startDate;
    const rangeEnd = iso > startDate ? iso : startDate;
    onSelectRange(rangeStart, rangeEnd);
  }

  return (
    <div className="calendar-box">
      <div className="calendar-nav">
        <button
          className="icon-btn"
          type="button"
          aria-label="Luna anterioară"
          onClick={() => setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <strong>{monthLabel}</strong>
        <button
          className="icon-btn"
          type="button"
          aria-label="Luna următoare"
          onClick={() => setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>

      <div className="calendar-grid" role="grid" aria-label="Calendar rezervări">
        {WEEKDAYS.map((day, index) => (
          <div key={`${day}-${index}`} className="calendar-weekday">
            {day}
          </div>
        ))}
        {cells.map((cell) => {
          const isStart = startDate === cell.iso;
          const isEnd = endDate === cell.iso;
          const isSelected = isStart || isEnd;
          const isInRange = Boolean(startDate && endDate && cell.iso > startDate && cell.iso < endDate);
          const isBooked = bookedRanges.some((range) => range.start <= cell.iso && range.end >= cell.iso);
          const isPast = cell.iso < todayIso;
          const classNames = ["calendar-day"];
          if (!cell.inMonth) classNames.push("is-outside");
          if (isBooked) classNames.push("is-booked");
          if (isInRange) classNames.push("is-in-range");
          if (isSelected) classNames.push("is-selected");

          return (
            <button
              key={cell.iso}
              type="button"
              className={classNames.join(" ")}
              disabled={isPast}
              onClick={() => handleDayClick(cell.iso)}
              title={isBooked ? "Zi cu rezervare existentă; alte intervale pot fi disponibile" : cell.iso}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
