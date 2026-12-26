"use client";

import { Check, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { longDay, moment, shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { DEPOSIT } from "@/lib/pricing";
import { send } from "@/lib/request";
import { photoOf, spacePhotos } from "@/lib/photos";
import type { HoldRow } from "@/lib/server/office";
import { spaceNames } from "@/lib/venue";
import { HourBar } from "../HourBar";
import { OfficeHead } from "./OfficeHead";
import { OfficePhoto } from "./OfficePhoto";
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
              <OfficePhoto src={photoOf(hold.package.type, hold.package.date)} width={240} height={120} />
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
  none: "No deposit, held by phone", waiting: "Waiting for the deposit", paid: `${usd(DEPOSIT)} deposit paid`, refunded: `${usd(DEPOSIT)} deposit sent back`,
};

function HoldScene({ hold }: { hold: HoldRow }) {
  const router = useRouter();
  const { isBusy, error, run } = useAction();
  const { package: chosen } = hold;
  const room = spacePhotos[chosen.space];
  const decide = (action: "book" | "release" | "refund") => run(async () => {
    await send(`/api/office/holds/${hold.id}`, "POST", { action });
    router.refresh();
  });

  return (
    <section className="card hold-scene">
      <OfficePhoto src={room.src} alt={room.alt} width={620} height={400} />
      <div>
        <header>
          <h2>{hold.name}</h2>
          <p>{spaceNames[chosen.space]}, {longDay(chosen.date)}, {chosen.guests} guests. {depositWords[hold.deposit]}.</p>
        </header>
        <strong>{stateWords(hold)}</strong>
        <HourBar left={hold.hoursLeft} />
        <footer>
          <span>Held since {moment(hold.createdAt)}</span>
          <span>{isLive(hold) ? "Ends" : "Ended"} {moment(hold.expiresAt)}</span>
        </footer>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="actions">
          {isLive(hold) && <button className="btn" disabled={isBusy} onClick={() => decide("release")}><X /> Release the date</button>}
          {hold.state === "held" && <button className="btn btn-primary" disabled={isBusy} onClick={() => decide("book")}><Check /> Contract signed, book it</button>}
          {hold.refundDue && <button className="btn btn-primary" disabled={isBusy} onClick={() => decide("refund")}><Undo2 /> Send {usd(DEPOSIT)} back</button>}
        </div>
      </div>
    </section>
  );
}
