"use client";

import { useState } from "react";
import { addDays, dayKind, monthDay } from "@/lib/dates";
import { marginOf, percent, usd } from "@/lib/money";
import { send } from "@/lib/request";
import type { Period, ProfitReport } from "@/lib/server/office";
import type { EventProfit } from "@/lib/server/profit";
import { Segmented } from "../Field";
import { EventCard } from "./EventCard";
import { OfficeHead } from "./OfficeHead";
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

      <section className="card">
        <header className="card-head">
          <h2 className="profit-figure">{usd(total.profit)} <span>profit, {percent(marginOf(total))} kept from {usd(total.totalIncome)} income</span></h2>
          <Segmented label="Period" value={period} onChange={openPeriod} options={[{ value: "finished", label: "Finished" }, { value: "ahead", label: "Booked ahead" }]} />
        </header>
        <WeekChart events={events} isLit={lit ? belongsTo(lit) : () => true} selected={eventId} onSelect={setEventId} />
      </section>

      <div className="profit-below">
        <Earners report={report} lit={lit} onLight={setLit} />
        <aside className="card"><EventCard id={eventId} onChanged={() => run(async () => setReport(await read(period)))} /></aside>
      </div>
    </>
  );
}


function Earners({ report, lit, onLight }: { report: ProfitReport; lit: string | null; onLight: (key: string | null) => void }) {
  const [by, setBy] = useState<"types" | "days">("types");
  const rows: Earner[] = report[by];
  const largest = Math.max(...rows.map((row) => Math.abs(row.profit / row.events)));
  return (
    <section className="card earners">
      <header className="card-head">
        <h2>Profit from an average event</h2>
        <Segmented label="Group by" value={by} onChange={(next) => { setBy(next); onLight(null); }} options={[{ value: "types", label: "Event" }, { value: "days", label: "Day" }]} />
      </header>
      <table>
        <thead><tr><th>{by === "types" ? "Event" : "Day"}</th><th colSpan={2}>Average</th><th>Kept</th><th>In all</th></tr></thead>
        <tbody>
          {rows.map((row) => {
            const average = row.profit / row.events;
            return (
              <tr key={row.key} data-lit={row.key === lit || undefined} onClick={() => onLight(row.key === lit ? null : row.key)}>
                <td><button className="link" aria-pressed={row.key === lit}>{row.label}</button><small>{eventCount(row.events)}</small></td>
                <td><meter value={Math.abs(average) / largest} data-loss={average < 0 || undefined} aria-hidden="true" /></td>
                <td>{usd(average)}</td>
                <td>{percent(marginOf(row))}</td>
                <td><strong>{usd(row.profit)}</strong></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
