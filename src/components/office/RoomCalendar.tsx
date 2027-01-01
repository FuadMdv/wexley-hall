"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { today } from "@/lib/clock";
import { addMonths, monthName, monthOf, shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { send } from "@/lib/request";
import type { CalendarEntry, CalendarMonth } from "@/lib/server/office";
import { Beside } from "./Beside";
import { DayList } from "./DayList";
import { EventCard } from "./EventCard";
import { HoldPanel } from "./HoldPanel";
import { MonthGrid, type FreeSpot } from "./MonthGrid";
import { NewHoldPanel } from "./NewHoldPanel";
import { OfficeHead } from "./OfficeHead";
import { useAction } from "./useAction";

type Selection = { entry: CalendarEntry } | { spot: FreeSpot };

/** The month opens on what cannot wait: the hold that ends first, or else the next event. */
function mostUrgent({ entries }: CalendarMonth): Selection | null {
  const holds = entries.filter((entry) => entry.kind === "hold").sort((a, b) => a.hoursLeft! - b.hoursLeft!);
  const next = entries.filter((entry) => entry.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  const entry = holds[0] ?? next[0] ?? entries[0];
  return entry ? { entry } : null;
}

export function RoomCalendar({ first }: { first: CalendarMonth }) {
  const router = useRouter();
  const [data, setData] = useState(first);
  const [selection, setSelection] = useState(() => mostUrgent(first));
  const [isPicked, setPicked] = useState(false);
  const { error, run } = useAction();

  const read = (month: string) => send<CalendarMonth>(`/api/office/calendar?month=${month}`);
  const openMonth = (month: string) => run(async () => {
    const next = await read(month);
    setData(next);
    setSelection(mostUrgent(next));
    setPicked(false);
  });
  /** After a decision: draw the month again and stay on the same room and day. */
  const changed = (date: string, space: string) => run(async () => {
    const next = await read(data.month);
    const entry = next.entries.find((item) => item.date === date && item.space === space);
    setData(next);
    setSelection(entry ? { entry } : mostUrgent(next));
    setPicked(false);
    router.refresh(); // the counts in the menu
  });
  const pick = (next: Selection) => { setSelection(next); setPicked(true); };
  const actions = { onEntry: (entry: CalendarEntry) => pick({ entry }), onFree: (spot: FreeSpot) => pick({ spot }) };

  const { saturdays, money } = data;
  return (
    <>
      <OfficeHead title={monthName(data.month)} note={`${saturdays.booked} of ${saturdays.total} Saturdays in the Main Hall are booked.${money ? ` ${usd(money.profit)} of profit is on the calendar.` : ""}`} />
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="calendar">
        <section className="card" aria-label="Room calendar">
          <div className="card-head">
            <div className="actions">
              <button className="btn btn-icon" aria-label="Month before" onClick={() => openMonth(addMonths(data.month, -1))}><ChevronLeft /></button>
              <button className="btn" disabled={data.month === monthOf(today())} onClick={() => openMonth(monthOf(today()))}>This month</button>
              <button className="btn btn-icon" aria-label="Next month" onClick={() => openMonth(addMonths(data.month, 1))}><ChevronRight /></button>
            </div>
          </div>
          <MonthGrid month={data.month} entries={data.entries} selected={selectedKey(selection)} {...actions} />
          <DayList month={data.month} entries={data.entries} {...actions} />
        </section>

        {selection && (
          <Beside title={titleOf(selection)} drawerBelow={1360} isPicked={isPicked} isBare={"entry" in selection && selection.entry.kind === "hold"} onClose={() => setPicked(false)}>
            {"spot" in selection && <NewHoldPanel key={selection.spot.date} spot={selection.spot} onDone={changed} />}
            {"entry" in selection && selection.entry.kind === "booking" && <EventCard id={selection.entry.id} onChanged={() => void read(data.month).then(setData)} />}
            {"entry" in selection && selection.entry.kind === "hold" && <HoldPanel key={selection.entry.id} entry={selection.entry} onDone={changed} />}
          </Beside>
        )}
      </div>
    </>
  );
}

const selectedKey = (selection: Selection | null) => selection === null ? undefined : "spot" in selection ? selection.spot.date : selection.entry.id;
const titleOf = (selection: Selection) => "spot" in selection ? shortDay(selection.spot.date) : selection.entry.name;
