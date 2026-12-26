"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { TODAY } from "@/lib/clock";
import { addDays, monthDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { CalendarEntry } from "@/lib/server/office";
import { ROOM_IDS, roomsIn, spaceNames } from "@/lib/venue";
import { Drawer } from "../../Drawer";
import { EventPanel } from "../EventPanel";

const DAYS = 7;
const WEEKS = 4;
/** The days take the first line of the grid. Then each room has a line for its name and one for its events. */
const lineOf = (room: number) => room * 2 + 3;
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });

/** Seven days of the three rooms. An event stands in its room, and one that takes the whole venue covers all three. */
export function RoomBoard({ entries }: { entries: CalendarEntry[] }) {
  const router = useRouter();
  const [week, setWeek] = useState(0);
  const [openId, setOpenId] = useState<string>();
  const days = Array.from({ length: DAYS }, (_, i) => addDays(TODAY, week * DAYS + i));
  const shown = entries.filter(({ date }) => days.includes(date));
  const open = entries.find(({ id }) => id === openId);

  return (
    <section className="card board">
      <header className="card-head">
        <h2><CalendarDays />{monthDay(days[0])} to {monthDay(days[DAYS - 1])}</h2>
        <ul className="board-key"><li data-kind="wedding">Wedding</li><li>Other event</li><li data-kind="hold">On hold</li></ul>
        <div className="pager">
          <button className="btn btn-icon" aria-label="Earlier week" disabled={week === 0} onClick={() => setWeek(week - 1)}><ChevronLeft /></button>
          <button className="btn btn-icon" aria-label="Later week" disabled={week === WEEKS - 1} onClick={() => setWeek(week + 1)}><ChevronRight /></button>
        </div>
      </header>
      <div className="board-grid">
        {days.map((date, i) => (
          <p key={date} className="board-day" style={{ gridColumn: i + 1 }} data-today={date === TODAY || undefined}>{weekday(date)} <b>{Number(date.slice(-2))}</b></p>
        ))}
        {ROOM_IDS.map((room, row) => (
          <Fragment key={room}>
            <h3 style={{ gridRow: lineOf(row) - 1 }}>{spaceNames[room]}</h3>
            {days.map((date, i) => <i key={date} style={{ gridArea: `${lineOf(row)} / ${i + 1}` }} />)}
          </Fragment>
        ))}
        {shown.map((entry) => {
          const rooms = roomsIn(entry.space);
          const place = { gridRow: `${lineOf(ROOM_IDS.indexOf(rooms[0]))} / span ${rooms.length * 2 - 1}`, gridColumn: days.indexOf(entry.date) + 1 };
          return entry.kind === "hold"
            ? <Link key={entry.id} className="board-event" data-kind="hold" style={place} href="/office/holds"><Words entry={entry} /></Link>
            : <button key={entry.id} className="board-event" data-kind={entry.type} style={place} onClick={() => setOpenId(entry.id)}><Words entry={entry} /></button>;
        })}
      </div>
      {open && (
        <Drawer title={open.name} onClose={() => setOpenId(undefined)}>
          <EventPanel id={open.id} onChanged={() => router.refresh()} />
        </Drawer>
      )}
    </section>
  );
}

const Words = ({ entry: { date, space, shortName, guests, profit, hoursLeft } }: { entry: CalendarEntry }) => (
  <>
    <small className="board-when">{weekday(date)} {Number(date.slice(-2))}, {spaceNames[space]}</small>
    <b>{shortName}</b>
    <small>{guests} guests</small>
    <strong>{profit === undefined ? `${hoursLeft} h left` : usd(profit)}</strong>
  </>
);
