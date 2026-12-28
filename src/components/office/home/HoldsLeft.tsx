import { Hourglass } from "lucide-react";
import Link from "next/link";
import { monthDay } from "@/lib/dates";
import { HOLD_HOURS } from "@/lib/holds";
import type { HoldRow } from "@/lib/server/office";

const SHOWN = 3;

/** The dates kept for someone, and how much of the 72 hours is left. */
export function HoldsLeft({ holds }: { holds: HoldRow[] }) {
  return (
    <section className="card holds-left">
      <header className="card-head"><h2>Holds</h2><Link href="/office/holds">See all</Link></header>
      <ul>
        {holds.slice(0, SHOWN).map((hold) => (
          <li key={hold.id}>
            <i className="round"><Hourglass /></i>
            <div>
              <b>{hold.name}</b>
              <small>{monthDay(hold.package.date)} <span>{hold.hoursLeft} h left</span></small>
              <span className="hold-bar"><i style={{ width: `${(hold.hoursLeft / HOLD_HOURS) * 100}%` }} /></span>
            </div>
          </li>
        ))}
      </ul>
      {holds.length === 0 && <p className="quiet">No date is on hold.</p>}
    </section>
  );
}
