"use client";

import { useState } from "react";
import { addDays, dayKind, monthDay } from "@/lib/dates";
import { marginOf, percent, usd } from "@/lib/money";
import { eventPhotos } from "@/lib/photos";
import { send } from "@/lib/request";
import type { Period, ProfitReport } from "@/lib/server/office";
import type { EventProfit } from "@/lib/server/profit";
import type { EventType } from "@/lib/venue";
import { Segmented } from "../Field";
import { EventCard } from "./EventCard";
import { OfficeHead } from "./OfficeHead";
import { OfficePhoto } from "./OfficePhoto";
import { useAction } from "./useAction";
import { WeekChart } from "./WeekChart";

/** A type of event or a day of the week: picking one dims the other events in the chart. */
type Earner = ProfitReport["types"][number] | ProfitReport["days"][number];
const belongsTo = (key: string) => (event: EventProfit) => event.type === key || dayKind(event.date) === key;

/** The event that kept the smallest part of its income: the first one to ask about. */
const weakest = (events: EventProfit[]) => events.reduce((worst, event) => (marginOf(event) < marginOf(worst) ? event : worst));

const eventCount = (count: number) => (count === 1 ? "1 event" : `${count} events`);

export function ProfitBoard({ first }: { first: ProfitReport }) {
  const [report, setReport] = useState(first);
  const [eventId, setEventId] = useState(() => weakest(first.events).id);
  const [lit, setLit] = useState<string | null>(null);
  const { error, run } = useAction();

  const read = (period: Period) => send<ProfitReport>(`/api/office/profit?period=${period}`);
  const openPeriod = (period: Period) => run(async () => {
    const next = await read(period);
    setReport(next);
    setEventId(weakest(next.events).id);
    setLit(null);
  });
  const { total, weekends, events, period } = report;
  const best = weekends.reduce((top, weekend) => (weekend.profit > top.profit ? weekend : top));
  const empty = weekends.filter((weekend) => weekend.events === 0).length;
  const isFinished = period === "finished";

  return (
    <>
      <OfficeHead
        title={`The best weekend ${isFinished ? "earned" : "will earn"} ${usd(best.profit)}`}
        note={`${monthDay(best.friday)} to ${monthDay(addDays(best.friday, 2))}, ${eventCount(best.events)}. ${empty} weekends ${isFinished ? "stood" : "are still"} empty.`}
      />
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="profit-top">
        <section className="card">
          <header className="card-head">
            <h2 className="profit-figure">{usd(total.profit)} <span>profit, {percent(marginOf(total))} kept from {usd(total.totalIncome)} income</span></h2>
            <Segmented label="Period" value={period} onChange={openPeriod} options={[{ value: "finished", label: "Finished" }, { value: "ahead", label: "Booked ahead" }]} />
          </header>
          <WeekChart events={events} isLit={lit ? belongsTo(lit) : () => true} selected={eventId} onSelect={setEventId} />
        </section>

        <aside className="card"><EventCard id={eventId} onChanged={() => run(async () => setReport(await read(period)))} /></aside>
      </div>
      <Earners report={report} lit={lit} onLight={setLit} />
    </>
  );
}

/** What an average event keeps, by its type or by its day. */
function Earners({ report, lit, onLight }: { report: ProfitReport; lit: string | null; onLight: (key: string | null) => void }) {
  const [by, setBy] = useState<"types" | "days">("types");
  const rows: Earner[] = report[by];
  return (
    <section className="earners">
      <header className="card-head">
        <h2>Profit from an average event</h2>
        <Segmented label="Group by" value={by} onChange={(next) => { setBy(next); onLight(null); }} options={[{ value: "types", label: "Event" }, { value: "days", label: "Day" }]} />
      </header>
      <ul>
        {rows.map((row) => {
          const average = row.profit / row.events;
          return (
            <li key={row.key}>
              <button className="card earner" aria-pressed={row.key === lit} onClick={() => onLight(row.key === lit ? null : row.key)}>
                {row.key in eventPhotos && <OfficePhoto src={eventPhotos[row.key as EventType]} width={250} height={130} />}
                <b>{row.label}</b>
                <strong className={average < 0 ? "bad" : undefined}>{usd(average)}</strong>
                <small>{eventCount(row.events)}, {percent(marginOf(row))} kept</small>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
