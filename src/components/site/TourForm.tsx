"use client";

import { ArrowRight, CalendarCheck } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { fullDay, longDay, titleDay } from "@/lib/dates";
import { messageOf, send } from "@/lib/request";
import { EVENT_TYPES, eventTypeNames, MAX_GUESTS, MIN_GUESTS } from "@/lib/venue";
import { Field } from "../Field";
import { DateField } from "./DateField";

type TourDay = { date: string; times: string[] };
type Slot = { date: string; time: string };

/** Two weeks of tours. Each square is a time: pick one, and say who is coming. */
export function TourForm({ days, times }: { days: TourDay[]; times: readonly string[] }) {
  const firstDay = days.find((day) => day.times.length > 0);
  const [slot, setSlot] = useState<Slot | null>(firstDay ? { date: firstDay.date, time: firstDay.times[0] } : null);
  const [eventDate, setEventDate] = useState("");
  const [booked, setBooked] = useState<Slot | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slot) return;
    if (!eventDate) return setError("Please pick the day of your event.");
    const { name, email, ...rest } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      setBooked(await send("/api/tours", "POST", { contact: { name, email }, ...rest, date: eventDate, tourDate: slot.date, tourTime: slot.time }));
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  if (booked) {
    return (
      <div className="tour-done" role="status">
        <h1>See you on {titleDay(booked.date)} at {booked.time}</h1>
        <p className="lead">Come to the main door on Monroe Street. Until then you can set the room and see your price.</p>
        <Link className="btn" href="/build">Build your event <ArrowRight /></Link>
      </div>
    );
  }
  return (
    <form className="form" onSubmit={submit}>
      <header>
        <h1>Walk through the rooms</h1>
        <p className="lead">About half an hour with the events office. Blue times are free.</p>
      </header>
      <div className="tour-weeks">
        {[days.slice(0, 5), days.slice(5)].map((week) => <TourWeek key={week[0].date} days={week} times={times} slot={slot} onPick={setSlot} />)}
      </div>
      {slot && <h2>{longDay(slot.date)} at {slot.time}</h2>}
      <div className="form-pair">
        <Field label="Your name"><input className="input" name="name" autoComplete="off" required minLength={2} /></Field>
        <Field label="Email"><input className="input" name="email" type="email" autoComplete="off" required /></Field>
      </div>
      <div className="tour-event">
        <Field label="Event"><select className="input" name="type">{EVENT_TYPES.map((type) => <option key={type} value={type}>{eventTypeNames[type]}</option>)}</select></Field>
        <DateField label="Event date" value={eventDate} onChange={setEventDate} opens="up" />
        <Field label="Guests"><input className="input" name="guests" type="number" min={MIN_GUESTS} max={MAX_GUESTS} required /></Field>
      </div>
      <Field label="Anything we should know"><input className="input" name="note" maxLength={500} /></Field>
      <p className="quiet">This is a demo. Please use a made-up name and email.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={isBusy || !slot}><CalendarCheck /> Book the tour</button>
    </form>
  );
}

function TourWeek({ days, times, slot, onPick }: { days: TourDay[]; times: readonly string[]; slot: Slot | null; onPick: (slot: Slot) => void }) {
  return (
    <div className="tour-week" role="group" aria-label={`Tours from ${longDay(days[0].date)}`}>
      <span />
      {days.map(({ date }) => <b key={date}>{longDay(date).slice(0, 3)}<small>{Number(date.slice(8))}</small></b>)}
      {times.map((time) => (
        <div key={time}>
          <small>{time}</small>
          {days.map((day) => (
            <button
              key={day.date} type="button" disabled={!day.times.includes(time)} aria-pressed={day.date === slot?.date && time === slot.time}
              aria-label={`${fullDay(day.date)}, ${time}`} onClick={() => onPick({ date: day.date, time })}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
