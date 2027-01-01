import { addDays, daysBetween } from "@/lib/dates";
import { uuidOf } from "./ids";

/** Walks through plain data and lets `change` rewrite every text in it. */
function mapTexts<T>(value: T, change: (text: string) => string): T {
  if (typeof value === "string") return change(value) as T;
  if (Array.isArray(value)) return value.map((item) => mapTexts(item, change)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapTexts(item, change)])) as T;
  return value;
}

/** Moves the example by whole weeks, so it ends this week and every date keeps its weekday. */
export function moveDates<T>(data: T, exampleDay: string, today: string): T {
  const days = Math.floor(daysBetween(exampleDay, today) / 7) * 7;
  const last = addDays(exampleDay, days);
  const months = (Number(last.slice(0, 4)) - Number(exampleDay.slice(0, 4))) * 12 + Number(last.slice(5, 7)) - Number(exampleDay.slice(5, 7));
  return mapTexts(data, (text) => {
    if (/^\d{4}-\d{2}-\d{2}($|T)/.test(text)) return addDays(text.slice(0, 10), days) + text.slice(10);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) return new Date(Date.UTC(Number(text.slice(0, 4)), Number(text.slice(5)) - 1 + months, 1)).toISOString().slice(0, 7);
    return text;
  });
}

/** Gives the example the ids it has in the tables, also where one record mentions another. */
export function withTableIds<T>(data: T, ids: Iterable<string>): T {
  const known = new Set(ids);
  return mapTexts(data, (text) => (known.has(text) ? uuidOf(text) : text));
}
