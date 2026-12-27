"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { monthDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { Evening } from "@/lib/server/home";
import { spaceNames } from "@/lib/venue";
import { Drawer } from "../../Drawer";
import { EventPanel } from "../EventPanel";

const SHOWN = 4;

/** The next booked evenings. One opens its full account. */
export function NextEvenings({ evenings }: { evenings: Evening[] }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string>();
  const open = evenings.find(({ id }) => id === openId);
  return (
    <section className="card evenings">
      <header className="card-head"><h2>Next in the house</h2><Link href="/office/calendar">All {evenings.length}</Link></header>
      <ul>
        {evenings.slice(0, SHOWN).map(({ id, name, package: booked, profit }) => {
          const [month, day] = monthDay(booked.date).split(" ");
          return (
            <li key={id}>
              <button className="row" onClick={() => setOpenId(id)}>
                <time dateTime={booked.date}><b>{day}</b>{month}</time>
                <span>{name}<small>{spaceNames[booked.space]}, {booked.guests} guests</small></span>
                <strong className={profit < 0 ? "bad" : undefined}>{usd(profit)}</strong>
              </button>
            </li>
          );
        })}
      </ul>
      {open && (
        <Drawer title={open.name} onClose={() => setOpenId(undefined)}>
          <EventPanel id={open.id} onChanged={() => router.refresh()} />
        </Drawer>
      )}
    </section>
  );
}
