"use client";

import { ArrowRight, CalendarDays } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { monthDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { photoOf } from "@/lib/photos";
import type { EventProfit } from "@/lib/server/profit";
import { eventTypeNames } from "@/lib/venue";
import { Drawer } from "../../Drawer";
import { EventPanel } from "../EventPanel";
import { OfficePhoto } from "../OfficePhoto";

/** So many evenings stand side by side on a laptop. */
const SHOWN = 5;
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });

/** The next events as tall photos. The chosen one opens wide and says what it brings. */
export function Evenings({ events }: { events: EventProfit[] }) {
  const router = useRouter();
  const next = events.toSorted((a, b) => a.date.localeCompare(b.date)).slice(0, SHOWN);
  const [chosenId, setChosenId] = useState(next[0]?.id);
  const [isOpen, setIsOpen] = useState(false);
  const chosen = next.find(({ id }) => id === chosenId) ?? next[0];

  return (
    <section className="evenings">
      <header className="card-head">
        <h2><CalendarDays />Next in the hall</h2>
        <Link href="/office/calendar">Whole calendar <ArrowRight /></Link>
      </header>
      {!chosen && <p className="quiet">Nothing is booked yet.</p>}
      <ul>
        {next.map((event) => {
          const { id, name, type, date, guests, profit } = event;
          return (
            <li key={id} data-chosen={id === chosen.id || undefined}>
              <button className="evening-photo" aria-pressed={id === chosen.id} aria-label={`${name}, ${monthDay(date)}`} onClick={() => setChosenId(id)}>
                <OfficePhoto src={photoOf(type, date)} width={420} height={560} />
              </button>
              <p className="evening-day" aria-hidden="true">{weekday(date)} <b>{Number(date.slice(-2))}</b></p>
              {id === chosen.id && (
                <div className="evening-facts">
                  <h3>{name}</h3>
                  <p>{eventTypeNames[type]}, {guests} guests</p>
                  <p><strong>{usd(profit)}</strong> planned profit</p>
                  <button className="btn" onClick={() => setIsOpen(true)}>Open event</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {isOpen && (
        <Drawer title={chosen.name} onClose={() => setIsOpen(false)}>
          <EventPanel id={chosen.id} onChanged={() => router.refresh()} />
        </Drawer>
      )}
    </section>
  );
}
