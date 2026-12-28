"use client";

import { Check, Hourglass, X } from "lucide-react";
import { longDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { minimumSpend, roomPrice } from "@/lib/pricing";
import { send } from "@/lib/request";
import type { CalendarEntry } from "@/lib/server/office";
import { eventTypeNames, spaceNames } from "@/lib/venue";
import { HourBar } from "../HourBar";
import { BlueCard } from "./BlueCard";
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
    <BlueCard
      icon={<Hourglass />}
      title={entry.name}
      value={`${left} hours left`}
      actions={
        <>
          <button className="btn" disabled={isBusy} onClick={() => decide("book")}><Check /> Contract signed, book it</button>
          <button className="btn btn-quiet" disabled={isBusy} onClick={() => decide("release")}><X /> Release the date</button>
        </>
      }
    >
      <HourBar left={left} />
      <dl>
        <div><dt>{longDay(entry.date)}</dt><dd>{spaceNames[entry.space]}</dd></div>
        <div><dt>{eventTypeNames[entry.type]}</dt><dd>{entry.guests} guests</dd></div>
        <div><dt>Room price that day</dt><dd>{usd(roomPrice(entry.space, entry.date))}</dd></div>
        <div><dt>Minimum spend</dt><dd>{usd(minimumSpend(entry.space, entry.date))}</dd></div>
      </dl>
      {error && <p role="alert">{error}</p>}
    </BlueCard>
  );
}
