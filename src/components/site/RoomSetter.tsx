"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { suggestPackage } from "@/lib/suggest";
import { capacity, layoutNames, LAYOUTS, MIN_GUESTS, packageQuery, type EventType, type Layout } from "@/lib/venue";
import { Segmented } from "../Field";
import { Slider } from "../Slider";
import { SpacePlan } from "../SpacePlan";

/** The event that is most often set this way. It decides about the stage and the dance floor. */
const usualEvent: Record<Layout, EventType> = { seated: "wedding", cocktail: "launch", theater: "conference" };

/** The Main Hall to scale. Tables and chairs follow the number of guests. */
export function RoomSetter({ date }: { date: string }) {
  const [layout, setLayout] = useState<Layout>("seated");
  const [wanted, setGuests] = useState(160);
  const most = capacity["main-hall"][layout];
  const guests = Math.min(wanted, most);
  const chosen = suggestPackage({ type: usualEvent[layout], date, guests, space: "main-hall" });

  return (
    <section className="wrap setter">
      <div className="sheet"><SpacePlan package={chosen} /></div>
      <div className="sheet setter-side">
        <h2>Set the Main Hall for your guests</h2>
        <Segmented label="Layout" value={layout} onChange={setLayout} options={LAYOUTS.map((id) => ({ value: id, label: layoutNames[id] }))} />
        <Slider label="Guests" shown={`${guests} of ${most}`} value={guests} min={MIN_GUESTS} max={most} onChange={setGuests} />
        <Link className="btn" href={`/build?${packageQuery(chosen)}`}>Price this room <ArrowRight /></Link>
      </div>
    </section>
  );
}
