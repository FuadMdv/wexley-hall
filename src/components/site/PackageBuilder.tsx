"use client";

import { Clock } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { RoomState } from "@/lib/availability";
import { longDay, monthOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import { priceList, quote, type IncomeGroup } from "@/lib/pricing";
import {
  BAR_IDS, barNames, capacity, chairNames, eventTypeNames, EVENT_TYPES, fits, LAYOUTS, layoutNames, MAX_BAR_HOURS, MAX_HOURS, MENU_IDS, menuNames,
  MIN_GUESTS, MIN_HOURS, packageQuery, SOUND_IDS, soundNames, SPACE_IDS, spaceNames, startingPackage, type EventType, type Package,
} from "@/lib/venue";
import { Field, Segmented } from "../Field";
import { Slider } from "../Slider";
import { SpacePlan } from "../SpacePlan";
import { DateField } from "./DateField";
import { PriceLines } from "./PriceLines";
import { useMonthDays } from "./useMonthDays";

const price = (cents: number, unit: string) => (cents ? `${usd(cents)} ${unit}`.trim() : "");
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const stateWords: Record<RoomState, string> = { free: "is free", held: "is on hold", booked: "is booked" };

/** The room to scale and its price on the left, every choice on the right. Both follow each choice at once. */
export function PackageBuilder({ start }: { start: Package }) {
  const [chosen, setChosen] = useState(start);
  const { days } = useMonthDays(monthOf(chosen.date));
  const state = days?.find((day) => day.date === chosen.date)?.spaces.find((offer) => offer.space === chosen.space)?.state;
  const total = quote(chosen);
  const sumOf = (group: IncomeGroup) => total.lines.reduce((sum, line) => sum + (line.group === group ? line.cents : 0), 0);

  function change(part: Partial<Package>) {
    const next = { ...chosen, ...part };
    // Keep the package possible: a smaller room or a shorter evening pulls the other numbers along.
    next.guests = Math.min(next.guests, capacity[next.space][next.layout]);
    next.barHours = Math.min(next.barHours, next.hours);
    setChosen(next);
    // The address follows, so the page can be reloaded or sent to a partner.
    window.history.replaceState(null, "", `/build?${packageQuery(next)}`);
  }

  return (
    <div className="wrap">
      <div className="build">
        <div className="build-room">
          <section>
            <h1>{spaceNames[chosen.space]}, {chosen.guests} guests</h1>
            <SpacePlan package={chosen} />
          </section>
          <section className="build-total" aria-label="Total">
            <p><strong>{usd(total.total)}</strong><span>{usd(total.perGuest)} per guest, with service and tax</span></p>
            <p aria-live="polite">{longDay(chosen.date)} {state && stateWords[state]}</p>
            {!state || state === "free"
              ? <Link className="btn btn-primary" href={`/hold?${packageQuery(chosen)}`}><Clock /> Hold this date</Link>
              : <Link className="btn btn-primary" href={`/check?${packageQuery(chosen)}`}>See free dates</Link>}
          </section>
        </div>

        <form className="build-choices" onSubmit={(e) => e.preventDefault()}>
          <Group title="Event" cents={sumOf("rooms")}>
            <div className="form-pair">
              <Field label="Kind">
                <select className="input" value={chosen.type} onChange={(e) => change({ ...startingPackage[e.target.value as EventType], type: e.target.value as EventType })}>
                  {EVENT_TYPES.map((type) => <option key={type} value={type}>{eventTypeNames[type]}</option>)}
                </select>
              </Field>
              <DateField label="Date" value={chosen.date} onChange={(date) => change({ date })} isFree={(day) => day.spaces.some((offer) => offer.space === chosen.space && offer.state === "free")} />
            </div>
            <Slider label="Guests" shown={String(chosen.guests)} value={chosen.guests} min={MIN_GUESTS} max={capacity[chosen.space][chosen.layout]} onChange={(guests) => change({ guests })} />
            <Segmented label="Layout" value={chosen.layout} onChange={(layout) => change({ layout })} options={LAYOUTS.map((layout) => ({ value: layout, label: layoutNames[layout] }))} />
            <div className="build-space">
              <Field label="Room">
                <select className="input" value={chosen.space} onChange={(e) => change({ space: e.target.value as Package["space"] })}>
                  {SPACE_IDS.map((space) => (
                    <option key={space} value={space} disabled={!fits(space, chosen.layout, chosen.guests)}>{spaceNames[space]}, up to {capacity[space][chosen.layout]}</option>
                  ))}
                </select>
              </Field>
              <Field label="Hours">
                <select className="input" value={chosen.hours} onChange={(e) => change({ hours: Number(e.target.value) })}>
                  {range(MIN_HOURS, MAX_HOURS).map((hours) => <option key={hours} value={hours}>{hours} hours{hours > priceList.includedHours ? `, ${hours - priceList.includedHours} extra` : ""}</option>)}
                </select>
              </Field>
            </div>
          </Group>

          <Group title="Food" cents={sumOf("catering")}>
            {MENU_IDS.map((menu) => <Choice key={menu} type="radio" name="menu" label={menuNames[menu]} note={price(priceList.menu[menu], "a guest")} on={chosen.menu === menu} onChange={() => change({ menu })} />)}
          </Group>

          <Group title="Bar" cents={sumOf("bar")}>
            {BAR_IDS.map((bar) => <Choice key={bar} type="radio" name="bar" label={barNames[bar]} note={price(priceList.barPerHour[bar], "a guest, each hour")} on={chosen.bar === bar} onChange={() => change({ bar })} />)}
            {chosen.bar !== "none" && (
              <Slider label="Open for" shown={`${chosen.barHours} ${chosen.barHours === 1 ? "hour" : "hours"}`} value={chosen.barHours} min={1} max={Math.min(MAX_BAR_HOURS, chosen.hours)} onChange={(barHours) => change({ barHours })} />
            )}
          </Group>

          <Group title="In the room" cents={sumOf("rentals")}>
            {chosen.layout !== "cocktail" && <Choice type="checkbox" label={chairNames.crossback} note={price(priceList.chair.crossback, "each")} on={chosen.chairs === "crossback"} onChange={(on) => change({ chairs: on ? "crossback" : "standard" })} />}
            {chosen.layout === "seated" && <Choice type="checkbox" label="Table linen" note={price(priceList.linenPerTable, "a table")} on={chosen.linens} onChange={(linens) => change({ linens })} />}
            {chosen.layout !== "theater" && <Choice type="checkbox" label="Dance floor" note={price(priceList.danceFloor, "")} on={chosen.danceFloor} onChange={(danceFloor) => change({ danceFloor })} />}
            {/* Rows of chairs always face a stage, so there it is not a choice. */}
            {chosen.layout !== "theater" && <Choice type="checkbox" label="Stage" note={price(priceList.stage, "")} on={chosen.stage} onChange={(stage) => change({ stage })} />}
            <Field label="Sound">
              <select className="input" value={chosen.sound} onChange={(e) => change({ sound: e.target.value as Package["sound"] })}>
                {SOUND_IDS.map((sound) => <option key={sound} value={sound}>{soundNames[sound]}{priceList.sound[sound] > 0 && `, ${usd(priceList.sound[sound])}`}</option>)}
              </select>
            </Field>
          </Group>
        </form>
      </div>

      <section className="build-price">
        <h2>What you pay for</h2>
        <PriceLines quote={total} />
      </section>
    </div>
  );
}

/** A part of the event with what it adds to the price. */
function Group({ title, cents, children }: { title: string; cents: number; children: ReactNode }) {
  return (
    <fieldset>
      <legend>{title} <span>{usd(cents)}</span></legend>
      {children}
    </fieldset>
  );
}

function Choice({ type, name, label, note, on, onChange }: { type: "radio" | "checkbox"; name?: string; label: string; note: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="choice">
      <input type={type} name={name} checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
      <small>{note}</small>
    </label>
  );
}
