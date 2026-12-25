"use client";

import { Check, X } from "lucide-react";
import { longDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { minimumSpend, roomPrice } from "@/lib/pricing";
import { send } from "@/lib/request";
import type { CalendarEntry } from "@/lib/server/office";
import { eventTypeNames, spaceNames } from "@/lib/venue";
import { useAction } from "./useAction";

/** A date on hold, with the two ways it can end. */
export function HoldPanel({ entry, onDone }: { entry: CalendarEntry; onDone: (date: string, space: string) => void }) {
  const { isBusy, error, run } = useAction();
  const left = entry.hoursLeft ?? 0;
  const decide = (action: "book" | "release") => run(async () => {
    await send(`/api/office/holds/${entry.id}`, "POST", { action });
    onDone(entry.date, entry.space);
  });

  return (
    <div className="panel">
      <header>
        <h2>{entry.name}</h2>
        <div className="facts">
          <p>{longDay(entry.date)}, {spaceNames[entry.space]}</p>
          <p>{eventTypeNames[entry.type]}, {entry.guests} guests</p>
        </div>
      </header>
      <section className="income">
        <p>The hold ends in</p>
        <strong>{left} hours</strong>
      </section>
      <dl className="ledger">
        <div><dt>Room price that day</dt><dd>{usd(roomPrice(entry.space, entry.date))}</dd></div>
        <div><dt>Minimum spend</dt><dd>{usd(minimumSpend(entry.space, entry.date))}</dd></div>
      </dl>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="panel-actions">
        <button className="btn btn-primary" disabled={isBusy} onClick={() => decide("book")}><Check /> Contract signed, book it</button>
        <button className="btn" disabled={isBusy} onClick={() => decide("release")}><X /> Release the date</button>
      </div>
    </div>
  );
}
