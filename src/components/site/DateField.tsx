"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { LAST_MONTH, TODAY } from "@/lib/clock";
import { addMonths, fullDay, monthName, monthOf, shortDay, weeksOf } from "@/lib/dates";
import type { DayOffer } from "@/lib/server/public";
import { useMonthDays } from "./useMonthDays";

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (date: string) => void;
  /** Days for which this is false are crossed out. Without it, every day from tomorrow can be picked. */
  isFree?: (day: DayOffer) => boolean;
  opens?: "up" | "down";
};

/** A date in American style with the free days of the hall. The browser's own field cannot show those. */
export function DateField({ label, value, onChange, isFree, opens = "down" }: DateFieldProps) {
  const [isOpen, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  const close = () => { setOpen(false); button.current?.focus(); };
  return (
    <div className="field date-field" ref={box} onKeyDown={(e) => { if (e.key === "Escape" && isOpen) close(); }}>
      <span id={id}>{label}</span>
      <button ref={button} type="button" className="input" aria-labelledby={`${id} ${id}-value`} aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        <span id={`${id}-value`}>{value ? shortDay(value) : "Pick a day"}</span><CalendarDays />
      </button>
      {isOpen && <DateChoice value={value} isFree={isFree} opens={opens} onPick={(date) => { onChange(date); close(); }} />}
    </div>
  );
}

function DateChoice({ value, isFree, opens, onPick }: Pick<DateFieldProps, "value" | "isFree" | "opens"> & { onPick: (date: string) => void }) {
  const [month, setMonth] = useState(monthOf(value || TODAY));
  const { days } = useMonthDays(month);
  const isTaken = (date: string) => {
    const day = days?.find((item) => item.date === date);
    return Boolean(day && isFree && !isFree(day));
  };
  return (
    <div className="date-choice" data-opens={opens} role="dialog" aria-label="Pick a day">
      <div className="date-month">
        <button type="button" className="btn btn-icon" aria-label="Month before" disabled={month === monthOf(TODAY)} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft /></button>
        <b aria-live="polite">{monthName(month)}</b>
        <button type="button" className="btn btn-icon" aria-label="Next month" disabled={month === LAST_MONTH} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight /></button>
      </div>
      <div className="date-days">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => <small key={name}>{name}</small>)}
        {weeksOf(month).flat().map((date) => monthOf(date) !== month ? <span key={date} /> : (
          <button key={date} type="button" disabled={date <= TODAY || isTaken(date)} data-taken={(date > TODAY && isTaken(date)) || undefined} aria-pressed={date === value} aria-label={fullDay(date)} onClick={() => onPick(date)}>
            {Number(date.slice(8))}
          </button>
        ))}
      </div>
    </div>
  );
}
