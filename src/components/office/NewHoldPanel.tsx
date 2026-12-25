"use client";

import { Clock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { longDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { minimumSpend, roomPrice } from "@/lib/pricing";
import { send } from "@/lib/request";
import { capacity, EVENT_TYPES, eventTypeNames, MIN_GUESTS, spaceNames } from "@/lib/venue";
import { Field, Segmented } from "../Field";
import type { FreeSpot } from "./MonthGrid";
import { useAction } from "./useAction";

/** For someone on the phone: keep a free date for 72 hours without a deposit. */
export function NewHoldPanel({ spot, onDone }: { spot: FreeSpot; onDone: (date: string, space: string) => void }) {
  const { isBusy, error, run } = useAction();
  const { date, rooms } = spot;
  const [room, setRoom] = useState(rooms[0]);

  function save(submit: FormEvent<HTMLFormElement>) {
    submit.preventDefault();
    const form = Object.fromEntries(new FormData(submit.currentTarget));
    const { name, email, type, guests } = form;
    void run(async () => {
      await send("/api/office/holds", "POST", { contact: { name, email }, type, guests, date, space: room });
      onDone(date, room);
    });
  }

  return (
    <div className="panel">
      <header>
        <h2>{spaceNames[room]} is free</h2>
        <p className="facts">{longDay(date)}</p>
      </header>
      {rooms.length > 1 && <Segmented label="Room" value={room} onChange={setRoom} options={rooms.map((id) => ({ value: id, label: spaceNames[id] }))} />}
      <dl className="ledger">
        <div><dt>Room price</dt><dd>{usd(roomPrice(room, date))}</dd></div>
        <div><dt>Minimum spend</dt><dd>{usd(minimumSpend(room, date))}</dd></div>
        <div><dt>Seated guests</dt><dd>up to {capacity[room].seated}</dd></div>
      </dl>
      <form className="form panel-form" onSubmit={save}>
        <Field label="Name"><input className="input" name="name" required minLength={2} /></Field>
        <Field label="Email"><input className="input" name="email" type="email" required /></Field>
        <div className="form-pair">
          <Field label="Event">
            <select className="input" name="type">{EVENT_TYPES.map((type) => <option key={type} value={type}>{eventTypeNames[type]}</option>)}</select>
          </Field>
          <Field label="Guests"><input className="input" name="guests" type="number" required min={MIN_GUESTS} max={capacity[room].cocktail} defaultValue={60} /></Field>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={isBusy}><Clock /> Hold for 72 hours</button>
      </form>
    </div>
  );
}
