"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { LAST_MONTH, TODAY } from "@/lib/clock";
import { addMonths, longDay, monthName, monthOf, weeksOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import { spacePhotos } from "@/lib/photos";
import type { DayOffer, SpaceOffer } from "@/lib/server/public";
import { capacity, EVENT_TYPES, eventTypeNames, layoutNames, LAYOUTS, MAX_GUESTS, MIN_GUESTS, spaceNames, startingPackage, type EventType, type Layout } from "@/lib/venue";
import { Field } from "../Field";
import { Slider } from "../Slider";
import { offersFor, useMonthDays, type Party } from "./useMonthDays";

type Question = Party & { type: EventType; date: string };

/** What a day says in the calendar: the lowest room price, or why there is none. */
function dayAnswer(day: DayOffer, party: Party) {
  const offers = offersFor(day, party);
  const free = offers.filter((offer) => offer.state === "free");
  if (free.length > 0) return { price: Math.min(...free.map((offer) => offer.room)), word: "" };
  return { price: null, word: offers.length === 0 ? "Too small" : offers.some((offer) => offer.state === "held") ? "On hold" : "Booked" };
}

/** A month of room prices, and beside it the rooms of the day that is picked. */
export function DateChecker({ start, firstDays }: { start: Question; firstDays: DayOffer[] }) {
  const [asked, setAsked] = useState(start);
  const [month, setMonth] = useState(monthOf(start.date));
  const { days, error } = useMonthDays(month, { [monthOf(start.date)]: firstDays });
  const chosen = days?.find((day) => day.date === asked.date && !day.past);

  return (
    <div className="wrap check">
      <header>
        <h1>Is your date free?</h1>
        <div className="check-form">
          <Field label="Event">
            <select className="input" value={asked.type} onChange={(e) => { const type = e.target.value as EventType; setAsked({ ...asked, type, layout: startingPackage[type].layout }); }}>
              {EVENT_TYPES.map((type) => <option key={type} value={type}>{eventTypeNames[type]}</option>)}
            </select>
          </Field>
          <Field label="Layout">
            <select className="input" value={asked.layout} onChange={(e) => { const layout = e.target.value as Layout; setAsked({ ...asked, layout, guests: Math.min(asked.guests, capacity.whole[layout]) }); }}>
              {LAYOUTS.map((layout) => <option key={layout} value={layout}>{layoutNames[layout]}</option>)}
            </select>
          </Field>
          <Slider label="Guests" shown={String(asked.guests)} value={asked.guests} min={MIN_GUESTS} max={Math.min(MAX_GUESTS, capacity.whole[asked.layout])} onChange={(guests) => setAsked({ ...asked, guests })} />
        </div>
      </header>
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="check-split">
        <section aria-label="Calendar">
          <div className="check-month">
            <h2>{monthName(month)}</h2>
            <div className="actions">
              <button className="btn btn-icon" aria-label="Month before" disabled={month === monthOf(TODAY)} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft /></button>
              <button className="btn btn-icon" aria-label="Next month" disabled={month === LAST_MONTH} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight /></button>
            </div>
          </div>
          <div className="dates">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => <small key={name}>{name}</small>)}
            {weeksOf(month).flat().map((date) => monthOf(date) !== month ? <span key={date} /> : (
              <DateCell key={date} date={date} day={days?.find((item) => item.date === date)} asked={asked} onPick={() => setAsked({ ...asked, date })} />
            ))}
          </div>
        </section>

        <section className="offers" aria-live="polite">
          {chosen ? <DayOffers day={chosen} asked={asked} /> : <h2>Pick a day to see the rooms</h2>}
        </section>
      </div>
    </div>
  );
}

function DateCell({ date, day, asked, onPick }: { date: string; day?: DayOffer; asked: Question; onPick: () => void }) {
  const number = Number(date.slice(8));
  if (!day || day.past) return <span className="date"><b>{number}</b></span>;
  const { price, word } = dayAnswer(day, asked);
  return (
    <button className="date" data-free={price !== null || undefined} aria-pressed={date === asked.date} aria-label={`${longDay(date)}, ${price === null ? word.toLowerCase() : `free from ${usd(price)}`}`} onClick={onPick}>
      <b>{number}</b>
      <span>{price === null ? word : usd(price)}</span>
    </button>
  );
}

/** The first free room is shown large. The others are lines below it. */
function DayOffers({ day, asked }: { day: DayOffer; asked: Question }) {
  const offers = offersFor(day, asked).sort((a, b) => a.room - b.room);
  const best = offers.find((offer) => offer.state === "free");
  const others = offers.filter((offer) => offer !== best);
  return (
    <>
      <h2>{longDay(day.date)}</h2>
      {offers.length === 0 && <p>No room fits {asked.guests} guests in this layout. Try another layout.</p>}
      {best && <BestOffer offer={best} asked={asked} />}
      {others.length > 0 && (
        <ul>
          {others.map((offer) => (
            <li key={offer.space}>
              <span><b>{spaceNames[offer.space]}</b><small>Up to {capacity[offer.space][asked.layout]} guests</small></span>
              {offer.state === "free"
                ? <Link href={planLink(offer, asked)}>{usd(offer.room)} <ArrowRight /></Link>
                : <span className="quiet">{offer.state === "held" ? "On hold for someone else" : "Booked"}</span>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function BestOffer({ offer, asked }: { offer: SpaceOffer; asked: Question }) {
  const photo = spacePhotos[offer.space];
  return (
    <article>
      <div className="photo"><Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 860px) 100vw, 440px" /></div>
      <h3>{spaceNames[offer.space]}<small>Up to {capacity[offer.space][asked.layout]} guests</small></h3>
      <dl className="ledger">
        <div><dt>Room</dt><dd>{usd(offer.room)}</dd></div>
        <div><dt>Minimum spend, with food and drinks</dt><dd>{usd(offer.minimum)}</dd></div>
      </dl>
      <Link className="btn btn-primary" href={planLink(offer, asked)}>Plan it here <ArrowRight /></Link>
    </article>
  );
}

const planLink = ({ space }: SpaceOffer, { type, date, guests }: Question) => `/build?${new URLSearchParams({ type, date, guests: String(guests), space })}`;
