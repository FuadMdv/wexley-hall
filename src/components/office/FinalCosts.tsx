"use client";

import { Check } from "lucide-react";
import type { FormEvent } from "react";
import { send } from "@/lib/request";
import type { Actuals } from "@/lib/server/costs";
import type { EventDetail } from "@/lib/server/office";
import { Field } from "../Field";
import { useAction } from "./useAction";

const roleNames: Record<Actuals["shifts"][number]["role"], string> = { captain: "Captain", server: "Servers", cook: "Cooks", bartender: "Bar" };

/** After the event the office replaces the plan with the real guests, hours and bills. The form starts with the plan. */
export function FinalCosts({ id, start, onSaved }: { id: string; start: Actuals; onSaved: (event: EventDetail) => void }) {
  const { isBusy, error, run } = useAction();

  function save(submit: FormEvent<HTMLFormElement>) {
    submit.preventDefault();
    const form = new FormData(submit.currentTarget);
    const text = (name: string) => String(form.get(name));
    const count = (name: string) => Number(form.get(name));
    const cents = (name: string) => Math.round(count(name) * 100);
    const actuals: Actuals = {
      guests: count("guests"),
      endedAt: text("endedAt"),
      shifts: start.shifts.map(({ role }, i) => ({ role, people: count(`people-${i}`), from: text(`from-${i}`), to: text(`to-${i}`) })),
      food: cents("food"),
      drinks: cents("drinks"),
      venue: { cleaning: cents("cleaning"), utilities: cents("utilities"), wear: cents("wear"), hired: cents("hired") },
      extrasBilled: cents("extrasBilled"),
    };
    void run(async () => onSaved(await send<EventDetail>(`/api/office/events/${id}/actuals`, "PUT", actuals)));
  }

  return (
    <form className="form panel-form" onSubmit={save}>
      <div>
        <h3>Enter the final costs</h3>
        <p className="quiet">The plan is filled in. Change what came out differently.</p>
      </div>
      <div className="form-pair">
        <Field label="Guests who came"><input className="input" name="guests" type="number" min={0} max={1000} required defaultValue={start.guests} /></Field>
        <Field label="Ended at"><input className="input" name="endedAt" type="time" required defaultValue={start.endedAt} /></Field>
        <Dollars name="food" label="Food" cents={start.food} />
        <Dollars name="drinks" label="Drinks" cents={start.drinks} />
        <Dollars name="cleaning" label="Cleaning" cents={start.venue.cleaning} />
        <Dollars name="utilities" label="Power and water" cents={start.venue.utilities} />
        <Dollars name="wear" label="Wear" cents={start.venue.wear} />
        <Dollars name="hired" label="Hired items" cents={start.venue.hired} />
      </div>
      <Dollars name="extrasBilled" label="Billed on top of the contract" cents={start.extrasBilled} />
      <fieldset className="form shifts">
        <legend>Staff: people, from, to</legend>
        {start.shifts.map(({ role, people, from, to }, i) => (
          <div className="shift" key={role}>
            <span>{roleNames[role]}</span>
            <input className="input" name={`people-${i}`} type="number" min={1} max={100} required defaultValue={people} aria-label={`${roleNames[role]}, people`} />
            <input className="input" name={`from-${i}`} type="time" required defaultValue={from} aria-label={`${roleNames[role]}, from`} />
            <input className="input" name={`to-${i}`} type="time" required defaultValue={to} aria-label={`${roleNames[role]}, to`} />
          </div>
        ))}
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={isBusy}><Check /> Save final costs</button>
    </form>
  );
}

function Dollars({ name, label, cents }: { name: string; label: string; cents: number }) {
  return (
    <Field label={`${label}, $`}>
      <input className="input" name={name} type="number" min={0} step={0.01} required defaultValue={cents / 100} />
    </Field>
  );
}
