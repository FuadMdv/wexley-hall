"use client";

import { CalendarDays, Heart, PartyPopper, Presentation, Rocket, UtensilsCrossed, Wallet } from "lucide-react";
import { useState, type ReactNode } from "react";
import { addDays, dayKind, monthDay } from "@/lib/dates";
import { marginOf, percent, usd } from "@/lib/money";
import { send } from "@/lib/request";
import type { Period, ProfitReport } from "@/lib/server/office";
import type { EventProfit } from "@/lib/server/profit";
import { Segmented } from "../Field";
import { BlueCard } from "./BlueCard";
import { EventCard } from "./EventCard";
import { OfficeHead } from "./OfficeHead";
import { useAction } from "./useAction";
import { WeekChart } from "./WeekChart";

/** A type of event or a day of the week: picking one dims the other events in the chart. */
type Earner = ProfitReport["types"][number] | ProfitReport["days"][number];
const belongsTo = (key: string) => (event: EventProfit) => event.type === key || dayKind(event.date) === key;

/** The event that kept the smallest part of its income: the first one to ask about. */
const weakest = (events: EventProfit[]) => events.toSorted((a, b) => marginOf(a) - marginOf(b)).at(0);

const eventCount = (count: number) => (count === 1 ? "1 event" : `${count} events`);

export function ProfitBoard({ first }: { first: ProfitReport }) {
  const [report, setReport] = useState(first);
  const [eventId, setEventId] = useState(() => weakest(first.events)?.id);
  const [lit, setLit] = useState<string | null>(null);
  const { error, run } = useAction();

  const read = (period: Period) => send<ProfitReport>(`/api/office/profit?period=${period}`);
  const openPeriod = (period: Period) => run(async () => {
    const next = await read(period);
    setReport(next);
    setEventId(weakest(next.events)?.id);
    setLit(null);
  });
  const { total, weekends, events, period } = report;
  const best = weekends.toSorted((a, b) => b.profit - a.profit).at(0);
  const empty = weekends.filter((weekend) => weekend.events === 0).length;
  const isFinished = period === "finished";

  return (
    <>
      <OfficeHead
        title={best ? `The best weekend ${isFinished ? "earned" : "will earn"} ${usd(best.profit)}` : isFinished ? "No weekend has earned yet" : "No weekend is booked yet"}
        note={best && `${monthDay(best.friday)} to ${monthDay(addDays(best.friday, 2))}, ${eventCount(best.events)}. ${empty} weekends ${isFinished ? "stood" : "are still"} empty.`}
      />
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="profit-top">
        <BlueCard icon={<Wallet />} title={isFinished ? "Profit so far" : "Profit booked ahead"} value={usd(total.profit)}>
          <dl>
            <div><dt>Income</dt><dd>{usd(total.totalIncome)}</dd></div>
            <div><dt>Kept from it</dt><dd>{percent(marginOf(total))}</dd></div>
          </dl>
        </BlueCard>
        <section className="card">
          <header className="card-head">
            <h2>Profit by weekend</h2>
            <Segmented label="Period" value={period} onChange={openPeriod} options={[{ value: "finished", label: "Finished" }, { value: "ahead", label: "Booked ahead" }]} />
          </header>
          {eventId ? <WeekChart events={events} isLit={lit ? belongsTo(lit) : () => true} selected={eventId} onSelect={setEventId} /> : <p className="quiet">Every event shows here with what it kept.</p>}
        </section>

        {eventId && <aside className="card"><EventCard id={eventId} onChanged={() => run(async () => setReport(await read(period)))} /></aside>}
      </div>
      {eventId && <Earners report={report} lit={lit} onLight={setLit} />}
    </>
  );
}

const ICONS: Record<string, ReactNode> = {
  wedding: <Heart />, "company-dinner": <UtensilsCrossed />, party: <PartyPopper />, launch: <Rocket />, conference: <Presentation />,
};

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
                <i className="round">{ICONS[row.key] ?? <CalendarDays />}</i>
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
