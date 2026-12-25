"use client";

import { ArrowRight, CalendarDays } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { longDay, monthOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import { quote } from "@/lib/pricing";
import { roomsBySize, suggestPackage } from "@/lib/suggest";
import { EVENT_TYPES, eventTypeNames, MAX_GUESTS, MIN_GUESTS, packageQuery, spaceNames, type EventType } from "@/lib/venue";
import { Field } from "../Field";
import { Slider } from "../Slider";
import { DateField } from "./DateField";
import { freeSpaces, useMonthDays } from "./useMonthDays";

/** Three answers give a full price on the first screen, for the smallest room that fits and is free. */
export function QuoteStarter({ firstDate }: { firstDate: string }) {
  const [event, setEvent] = useState({ type: "wedding" as EventType, date: firstDate, guests: 120 });
  const { days } = useMonthDays(monthOf(event.date));

  const usual = suggestPackage(event);
  const day = days?.find((item) => item.date === event.date);
  const free = day && freeSpaces(day, usual);
  const space = roomsBySize.find((id) => free?.includes(id));
  const chosen = { ...usual, space: space ?? usual.space };
  const isTaken = free !== undefined && !space;
  const price = quote(chosen);

  return (
    <div className="starter">
      <Field label="Event">
        <select className="input" value={event.type} onChange={(e) => setEvent({ ...event, type: e.target.value as EventType })}>
          {EVENT_TYPES.map((type) => <option key={type} value={type}>{eventTypeNames[type]}</option>)}
        </select>
      </Field>
      <DateField label="Date" value={event.date} opens="up" onChange={(date) => setEvent({ ...event, date })} isFree={(item) => freeSpaces(item, usual).length > 0} />
      <Slider label="Guests" shown={String(event.guests)} value={event.guests} min={MIN_GUESTS} max={MAX_GUESTS} onChange={(guests) => setEvent({ ...event, guests })} />
      <p className="starter-price" aria-live="polite">
        <strong>{usd(price.total)}</strong>
        <span>{isTaken ? `${longDay(event.date)} is taken` : `${spaceNames[chosen.space]}, with service and tax`}</span>
      </p>
      {isTaken
        ? <Link className="btn btn-primary" href={`/check?${packageQuery(chosen)}`}><CalendarDays /> See free dates</Link>
        : <Link className="btn btn-primary" href={`/build?${packageQuery(chosen)}`}>Plan this event <ArrowRight /></Link>}
    </div>
  );
}
