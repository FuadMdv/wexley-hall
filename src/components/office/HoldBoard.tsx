"use client";

import { Check, Hourglass, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { longDay, moment, shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { DEPOSIT } from "@/lib/pricing";
import { send } from "@/lib/request";
import type { HoldRow } from "@/lib/server/office";
import { spaceNames } from "@/lib/venue";
import { HourBar } from "../HourBar";
import { SpacePlan } from "../SpacePlan";
import { BlueCard } from "./BlueCard";
import { OfficeHead } from "./OfficeHead";
import { useAction } from "./useAction";

const isLive = (hold: HoldRow) => hold.state === "held" || hold.state === "paying";

/** The hold that is picked with its room and its 72 hours, and all the others below. */
export function HoldBoard({ holds }: { holds: HoldRow[] }) {
  // What ends first comes first, and what has ended comes last.
  const rows = [...holds.filter(isLive), ...holds.filter((hold) => !isLive(hold))];
  const [id, setId] = useState(rows[0]?.id);
  const chosen = rows.find((hold) => hold.id === id) ?? rows[0];
  const live = holds.filter(isLive).length;
  const refunds = holds.filter((hold) => hold.refundDue).length;

  return (
    <>
      <OfficeHead title={live === 1 ? "1 date is on hold" : `${live} dates are on hold`} note={refunds ? `${refunds} ${refunds === 1 ? "deposit" : "deposits"} to send back.` : undefined} />
      {chosen && <HoldScene key={chosen.id} hold={chosen} />}
      <ul className="hold-list">
        {rows.map((hold) => (
          <li key={hold.id}>
            <button className="card hold-card" aria-pressed={hold.id === chosen.id} onClick={() => setId(hold.id)}>
              <i className="round"><Hourglass /></i>
              <b>{hold.name}</b>
              <small>{shortDay(hold.package.date)}, {spaceNames[hold.package.space]}</small>
              <span>{stateWords(hold)}<strong>{usd(hold.total)}</strong></span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function stateWords(hold: HoldRow) {
  if (hold.refundDue) return `${usd(DEPOSIT)} to send back`;
  return { held: `${hold.hoursLeft} hours left`, paying: "Paying now", expired: "Ended", released: "Released", booked: "Booked" }[hold.state];
}

const depositWords: Record<HoldRow["deposit"], string> = {
  none: "None, held by phone", waiting: "Not paid yet", paid: `${usd(DEPOSIT)} paid`, refunded: `${usd(DEPOSIT)} sent back`,
};

function HoldScene({ hold }: { hold: HoldRow }) {
  const router = useRouter();
  const { isBusy, error, run } = useAction();
  const { package: chosen } = hold;
  const decide = (action: "book" | "release" | "refund") => run(async () => {
    await send(`/api/office/holds/${hold.id}`, "POST", { action });
    router.refresh();
  });

  return (
    <div className="hold-scene">
      <section className="card">
        <header className="card-head">
          <h2>{spaceNames[chosen.space]}</h2>
          <span className="quiet">{longDay(chosen.date)}, {chosen.guests} guests</span>
        </header>
        <SpacePlan package={chosen} height={360} />
      </section>
      <BlueCard
        icon={<Hourglass />}
        title={hold.name}
        value={stateWords(hold)}
        actions={
          <>
            {hold.state === "held" && <button className="btn" disabled={isBusy} onClick={() => decide("book")}><Check /> Contract signed, book it</button>}
            {hold.refundDue && <button className="btn" disabled={isBusy} onClick={() => decide("refund")}><Undo2 /> Send {usd(DEPOSIT)} back</button>}
            {isLive(hold) && <button className="btn btn-quiet" disabled={isBusy} onClick={() => decide("release")}><X /> Release the date</button>}
          </>
        }
      >
        <HourBar left={hold.hoursLeft} />
        <dl>
          <div><dt>{isLive(hold) ? "Ends" : "Ended"}</dt><dd>{moment(hold.expiresAt)}</dd></div>
          <div><dt>Quote</dt><dd>{usd(hold.total)}</dd></div>
          <div><dt>Deposit</dt><dd>{depositWords[hold.deposit]}</dd></div>
        </dl>
        {error && <p role="alert">{error}</p>}
      </BlueCard>
    </div>
  );
}
