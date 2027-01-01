"use client";

import Link from "next/link";
import { useState } from "react";
import { today } from "@/lib/clock";
import { monthName, monthOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { MonthProfit } from "@/lib/server/home";

const STEP = 2_000_000;

/** What the venue keeps in each month. The dashed line is the average month. */
export function MonthProfits({ months }: { months: MonthProfit[] }) {
  const thisMonth = monthOf(today());
  const [picked, setPicked] = useState(months.some(({ month }) => month === thisMonth) ? thisMonth : months[0]?.month);
  const top = Math.max(STEP, Math.ceil(Math.max(...months.map(({ profit }) => profit)) / STEP) * STEP);
  const average = months.reduce((sum, { profit }) => sum + profit, 0) / Math.max(1, months.length);
  const share = (cents: number) => `${(Math.max(0, cents) / top) * 100}%`;

  return (
    <section className="card month-profits">
      <header className="card-head"><h2>Profit by month</h2><Link href="/office/profit">See all</Link></header>
      <div className="profit-plot">
        {Array.from({ length: top / STEP + 1 }, (_, i) => i * STEP).map((cents) => <span key={cents} className="profit-step" style={{ bottom: share(cents) }}>{cents ? `$${cents / 100_000}k` : "$0"}</span>)}
        <div className="profit-columns">
          {months.map(({ month, profit, events }) => (
            <button key={month} aria-pressed={month === picked} aria-label={`${monthName(month)}: ${usd(profit)} from ${events} events`} onClick={() => setPicked(month)} onMouseEnter={() => setPicked(month)}>
              <i style={{ height: share(profit) }}>
                {month === picked && <span><b>{usd(profit)}</b>{events} {events === 1 ? "event" : "events"}</span>}
              </i>
              <small>{monthName(month).slice(0, 3)}</small>
            </button>
          ))}
        </div>
        <span className="profit-average" style={{ bottom: share(average) }} title={`An average month: ${usd(average)}`} />
      </div>
    </section>
  );
}
