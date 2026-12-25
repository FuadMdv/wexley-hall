"use client";

import { ChartColumn, ChevronRight, Gem, PartyPopper, Presentation, Rocket, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TODAY } from "@/lib/clock";
import { monthDay, monthName, monthOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import { byMonth } from "@/lib/months";
import type { EventProfit } from "@/lib/server/profit";
import { eventTypeNames, type EventType } from "@/lib/venue";
import { Drawer } from "../../Drawer";
import { EventPanel } from "../EventPanel";
import { MonthChart } from "./MonthChart";

const FIRST_ROWS = 6;
const typeIcons = { wedding: Gem, "company-dinner": UtensilsCrossed, launch: Rocket, conference: Presentation, party: PartyPopper } satisfies Record<EventType, unknown>;

/** Income and profit of every month. A month lists its events, and an event opens its full account. */
export function YearCard({ events }: { events: EventProfit[] }) {
  const router = useRouter();
  const months = byMonth(events);
  // The month that has just ended is the one people ask about.
  const lastFull = months.findLastIndex(({ month }) => month < monthOf(TODAY));
  const [chosen, setChosen] = useState(Math.max(0, lastFull));
  const [openId, setOpenId] = useState<string>();
  if (months.length === 0) return <section className="card"><p className="quiet">There are no events here yet.</p></section>;

  const { month, income, profit, events: ofMonth } = months[chosen];
  const isBooked = month >= monthOf(TODAY);
  const open = events.find((event) => event.id === openId);

  return (
    <section className="card year">
      <header className="card-head">
        <h2><ChartColumn />Income and profit by month</h2>
        <ul className="year-key"><li>Income</li><li>Profit</li><li>Booked</li></ul>
      </header>
      <p className="year-lead"><strong>{usd(profit)}</strong>{isBooked ? "planned" : "earned"} in {monthName(month)} from {usd(income)}</p>
      <MonthChart months={months} chosen={chosen} onChoose={setChosen} />

      <header className="year-events">
        <h3>{ofMonth.length} {ofMonth.length === 1 ? "event" : "events"} in {monthName(month).split(" ")[0]}</h3>
        <Link href="/office/profit">All events</Link>
      </header>
      <ul>
        {ofMonth.toReversed().slice(0, FIRST_ROWS).map((event) => <li key={event.id}><EventRow event={event} onOpen={() => setOpenId(event.id)} /></li>)}
      </ul>
      {open && (
        <Drawer title={open.name} onClose={() => setOpenId(undefined)}>
          <EventPanel id={open.id} onChanged={() => router.refresh()} />
        </Drawer>
      )}
    </section>
  );
}

function EventRow({ event: { name, type, date, profit }, onOpen }: { event: EventProfit; onOpen: () => void }) {
  const Icon = typeIcons[type];
  return (
    <button className="event-row" onClick={onOpen}>
      <i><Icon /></i>
      <span><b>{name}</b><small>{eventTypeNames[type]}, {monthDay(date)}</small></span>
      <strong className={profit < 0 ? "bad" : undefined}>{usd(profit)}</strong>
      <ChevronRight />
    </button>
  );
}
