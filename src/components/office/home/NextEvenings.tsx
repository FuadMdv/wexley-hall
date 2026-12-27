"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { Evening } from "@/lib/server/home";
import { Drawer } from "../../Drawer";
import { FloorPlan } from "../../FloorPlan";
import { planOf } from "../../SpacePlan";
import { EventPanel } from "../EventPanel";

const SHOWN = 4;

/** The next booked evenings, each as its own room with its own tables. One opens its full account. */
export function NextEvenings({ evenings }: { evenings: Evening[] }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string>();
  const open = evenings.find(({ id }) => id === openId);
  return (
    <>
      <section className="evenings">
        <header>
          <h2>Next in the house</h2>
          <Link href="/office/calendar">All {evenings.length} booked events <ArrowRight /></Link>
        </header>
        <ul>
          {evenings.slice(0, SHOWN).map(({ id, name, package: booked, profit }) => (
            <li key={id}>
              <button onClick={() => setOpenId(id)}>
                <span className="evening-room"><FloorPlan bare height={104} {...planOf(booked)[0]} /></span>
                <b>{name}</b>
                <small>{shortDay(booked.date)}, {booked.guests} guests <em className={profit < 0 ? "bad" : undefined}>{usd(profit)}</em></small>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {open && (
        <Drawer title={open.name} onClose={() => setOpenId(undefined)}>
          <EventPanel id={open.id} onChanged={() => router.refresh()} />
        </Drawer>
      )}
    </>
  );
}
