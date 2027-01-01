import { today } from "../clock";
import { monthOf } from "../dates";
import type { Package } from "../venue";
import { holdRows, leadDetails, type HoldRow, type LeadDetail, type TriedQuote } from "./office";
import type { Person } from "./people";
import { profitOf } from "./profit";
import { store } from "./store";

/** The office home: the quotes that wait for a decision, and the events that come next. */

/** Only people who see profit have a home, so the money is always there. */
export type OpenQuote = Pick<LeadDetail, "lead" | "dateIsFree"> & { drafted: Required<TriedQuote> };

export type Evening = { id: string; name: string; package: Package; profit: number };

export type Home = {
  /** Every booked event from today on, the nearest first. */
  evenings: Evening[];
  quotes: OpenQuote[];
  /** Dates that are kept for someone, the one that ends first on top. */
  holds: HoldRow[];
  months: MonthProfit[];
};

export type MonthProfit = { month: string; profit: number; events: number };

export async function officeHome(person: Person): Promise<Home> {
  const [evenings, quotes, holds, months] = await Promise.all([bookedEvenings(), openQuotes(person), liveHolds(), profitByMonth()]);
  return { evenings, quotes, holds, months };
}

async function liveHolds(): Promise<HoldRow[]> {
  const holds = await holdRows();
  return holds.filter(({ state }) => state === "held" || state === "paying").sort((a, b) => a.hoursLeft - b.hoursLeft);
}

/** The months of this year with the profit of their events, finished and booked. */
async function profitByMonth(): Promise<MonthProfit[]> {
  const { bookings } = await store.read();
  const booked = bookings.filter((booking) => !booking.cancelled);
  return Array.from({ length: 12 }, (_, index) => `${today().slice(0, 4)}-${String(index + 1).padStart(2, "0")}`)
    .map((month) => {
      const events = booked.filter((booking) => monthOf(booking.package.date) === month);
      return { month, events: events.length, profit: events.reduce((sum, booking) => sum + profitOf(booking).profit, 0) };
    })
    .filter(({ events }) => events > 0);
}

async function bookedEvenings(): Promise<Evening[]> {
  const { bookings } = await store.read();
  return bookings
    .filter((booking) => booking.package.date >= today() && !booking.cancelled)
    .sort((a, b) => a.package.date.localeCompare(b.package.date))
    .map((booking) => ({ id: booking.id, name: booking.name, package: booking.package, profit: profitOf(booking).profit }));
}

/** New leads for everyone who prices them. The owner also gets the quotes that wait for the owner's word. */
async function openQuotes(person: Person): Promise<OpenQuote[]> {
  const waits = ({ lead, drafted }: LeadDetail) => lead.status === "New" || (person.isOwner && drafted.approval === "asked");
  return (await leadDetails(person)).filter(waits).flatMap(({ lead, dateIsFree, drafted: { money, ...price } }) =>
    money ? [{ lead, dateIsFree, drafted: { ...price, money } }] : [],
  );
}
