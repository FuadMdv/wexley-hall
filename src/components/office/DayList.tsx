import { today } from "@/lib/clock";
import { dayKind, monthOf, shortDay, weeksOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { CalendarEntry } from "@/lib/server/office";
import { spaceNames } from "@/lib/venue";
import { freeRooms, type CalendarProps } from "./MonthGrid";

/** The same month on a phone: days with an event, and every weekend day that still has a free room. */
export function DayList({ month, entries, onEntry, onFree }: CalendarProps) {
  const days = weeksOf(month).flat().filter((day) => monthOf(day) === month);
  const rows = days
    .map((day) => ({ day, own: entries.filter((entry) => entry.date === day), rooms: day <= today() || dayKind(day) === "weekday" ? [] : freeRooms(day, entries) }))
    .filter(({ own, rooms }) => own.length > 0 || rooms.length > 0);

  if (rows.length === 0) return <p className="day-list quiet">No events in this month.</p>;
  return (
    <ul className="day-list">
      {rows.map(({ day, own, rooms }) => (
        <li key={day}>
          <b>{shortDay(day)}</b>
          {own.map((entry) => (
            <button key={entry.id} className="row" onClick={() => onEntry(entry)}>
              <span>{entry.name}<small>{spaceNames[entry.space]}, {entry.guests} guests</small></span>
              <strong>{figureOf(entry)}</strong>
            </button>
          ))}
          {rooms.length > 0 && (
            <button className="day-free" onClick={() => onFree({ date: day, rooms })}>Free: {rooms.map((room) => spaceNames[room]).join(", ")}</button>
          )}
        </li>
      ))}
    </ul>
  );
}

function figureOf(entry: CalendarEntry) {
  if (entry.kind === "hold") return `${entry.hoursLeft} h left`;
  return entry.profit !== undefined && usd(entry.profit);
}
