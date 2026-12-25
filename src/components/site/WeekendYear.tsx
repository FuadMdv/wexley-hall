"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import type { RoomState } from "@/lib/availability";
import { fullDay, monthName, monthOf, weekdayIndex } from "@/lib/dates";
import { usd } from "@/lib/money";

/** One Friday, Saturday or Sunday in the Main Hall. */
export type WeekendDay = { date: string; state: RoomState; room: number };
/** Three days a week, so one step to the side is three days away. */
const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -3, ArrowRight: 3 };
const stateWords: Record<RoomState, string> = { free: "Free", held: "On hold", booked: "Booked" };

/** A year of weekends, month by month. Free days are blue. */
export function WeekendYear({ days, first }: { days: WeekendDay[]; first: string }) {
  const [picked, setPicked] = useState(first);
  const field = useRef<HTMLDivElement>(null);
  const day = days.find(({ date }) => date === picked)!;

  function move(event: KeyboardEvent, index: number) {
    const next = days[index + steps[event.key]];
    if (!next) return;
    event.preventDefault();
    setPicked(next.date);
    field.current?.querySelector<HTMLButtonElement>(`[data-date="${next.date}"]`)?.focus();
  }

  // A weekend belongs to the month of its Saturday, the second of the three days.
  const placed = days.map((item, index) => ({ ...item, index, month: monthOf(days[index - (index % 3) + 1].date) }));
  const months = [...new Set(placed.map(({ month }) => month))];
  return (
    <>
      <div className="year" ref={field}>
        {months.map((month) => (
          <div key={month} role="group" aria-label={monthName(month)}>
            <b>{monthName(month).slice(0, 3)}</b>
            <div className="year-days">
              {placed.filter((item) => item.month === month).map(({ date, state, index }) => (
                <button
                  key={date} data-date={date} data-state={state} tabIndex={date === picked ? 0 : -1} aria-pressed={date === picked}
                  aria-label={`${fullDay(date)}, ${stateWords[state].toLowerCase()}`} onClick={() => setPicked(date)} onKeyDown={(e) => move(e, index)}
                  style={{ gridRow: weekdayIndex(date) - 3 }}
                >
                  {Number(date.slice(8))}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="year-day" aria-live="polite">
        <h3>{fullDay(day.date)}</h3>
        <p>{day.state === "free" ? `The Main Hall is free, ${usd(day.room)} for the room` : stateWords[day.state]}</p>
        {day.state === "free"
          ? <Link className="btn btn-primary" href={`/build?date=${day.date}&space=main-hall`}>Plan this date <ArrowRight /></Link>
          : <Link className="btn" href={`/check?date=${day.date}`}>See other days <ArrowRight /></Link>}
      </div>
    </>
  );
}
