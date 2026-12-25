import { roomStates, spaceState } from "../availability";
import { NOW, TODAY } from "../clock";
import { dayKind, monthOf, weeksOf } from "../dates";
import { holdState, hoursLeft, refundIsDue, type Contact, type Hold } from "../holds";
import { DEPOSIT, type Quote } from "../pricing";
import { roomsIn, type EventType, type Package, type SpaceId } from "../venue";
import { approvalState, mayGoOut, type ApprovalState } from "./approvals";
import { actualsFromPlan, type Actuals } from "./costs";
import { comparePlan, ledgerOf, plannedLedger, type Comparison, type Ledger } from "./ledger";
import type { Person } from "./people";
import { byDay, byType, byWeekend, profitOf, sumUp, type EventProfit, type ProfitSum } from "./profit";
import { takenPackages, type Booking, type Lead, type Records } from "./records";
import { addMinutes, minutesOf, usualStart, type StaffLine } from "./staffing";
import { store } from "./store";
import { whatIf, type WhatIf } from "./whatIf";

/** What the office screens show. Each view leaves out what the person may not see, so it never reaches the browser. */

// ---------- Calendar ----------

export type CalendarEntry = {
  id: string;
  kind: "booking" | "hold";
  date: string;
  space: SpaceId;
  shortName: string;
  name: string;
  guests: number;
  type: EventType;
  /** Only for holds. */
  hoursLeft?: number;
  /** Only for bookings, and missing for people who do not see profit. */
  profit?: number;
};

export type CalendarMonth = {
  month: string;
  entries: CalendarEntry[];
  saturdays: { total: number; booked: number };
  liveHolds: number;
  /** Missing for people who do not see profit. */
  money?: ProfitSum;
};

/** Calendar cells are narrow: "Sutter and Walsh" becomes "Sutter Walsh". */
const shorten = (name: string) => name.replace(/,.*$/, "").replace(" and ", " ").split(" ").slice(0, 2).join(" ");
/** A hold also shows its hours, so it gets one word: "Kendall and Marsh" is Kendall, "June Parker, wedding" is Parker. */
const oneWord = (name: string, isPerson: boolean) => (isPerson && name.includes(",") ? name.replace(/,.*$/, "").split(" ").at(-1)! : name.split(/[ ,]/)[0]);

const holdName = (hold: Hold, leads: Lead[]) => leads.find((lead) => lead.id === hold.leadId)?.name ?? hold.contact.name;
const isLive = (hold: Hold) => ["held", "paying"].includes(holdState(hold, NOW));

export async function calendarMonth(month: string, person: Person): Promise<CalendarMonth> {
  const { bookings, holds, leads } = await store.read();
  const shown = new Set(weeksOf(month).flat());
  const booked = bookings.filter((booking) => !booking.cancelled && shown.has(booking.package.date));
  const live = holds.filter(isLive).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  const saturdays = [...shown].filter((day) => monthOf(day) === month && dayKind(day) === "saturday");
  const hallIsBooked = (day: string) => booked.some((b) => b.package.date === day && roomsIn(b.package.space).includes("main-hall"));

  return {
    month,
    entries: [
      ...booked.map((b): CalendarEntry => ({
        id: b.id, kind: "booking", shortName: b.shortName, name: b.name, ...only(b.package),
        ...(person.seesProfit && { profit: profitOf(b).profit }),
      })),
      ...live.filter((hold) => shown.has(hold.package.date)).map((hold): CalendarEntry => ({
        id: hold.id, kind: "hold", shortName: oneWord(holdName(hold, leads), !hold.contact.company), name: holdName(hold, leads), ...only(hold.package),
        hoursLeft: hoursLeft(hold, NOW),
      })),
    ],
    saturdays: { total: saturdays.length, booked: saturdays.filter(hallIsBooked).length },
    liveHolds: live.length,
    ...(person.seesProfit && { money: sumUp(booked.filter((b) => monthOf(b.package.date) === month).map(profitOf)) }),
  };
}

const only = ({ date, space, guests, type }: Package) => ({ date, space, guests, type });

// ---------- One event ----------

export type EventDetail = {
  id: string;
  name: string;
  contact: Contact;
  package: Package;
  quote: Quote;
  depositPaid: number;
  isPast: boolean;
  startsAt: string;
  endsAt: string;
  /** The event runs past midnight. */
  endsNextDay: boolean;
  /** The day it was called off. */
  cancelledOn?: string;
  /** Missing for people who do not see profit. */
  money?: EventProfit & { staffPlan: StaffLine[] };
  /** The full account of the event, for the same people. */
  account?: {
    ledger: Ledger;
    /** Plan against reality. Null until the real numbers are in. */
    comparison: Comparison | null;
    /** For the form after the event: the saved numbers, or the plan to start from. */
    actuals: Actuals;
  };
};

export async function eventDetail(id: string, person: Person): Promise<EventDetail | null> {
  const { bookings } = await store.read();
  const booking = bookings.find((item) => item.id === id);
  if (!booking) return null;
  const { name, contact, package: chosen, quote, depositPaid, startsAt, cancelled } = booking;
  return {
    id, name, contact, package: chosen, quote, depositPaid, isPast: chosen.date < TODAY,
    startsAt, endsAt: addMinutes(startsAt, chosen.hours * 60), endsNextDay: minutesOf(startsAt) + chosen.hours * 60 >= 24 * 60,
    cancelledOn: cancelled?.on,
    ...(person.seesProfit && {
      money: { ...profitOf(booking), staffPlan: plannedLedger(chosen, quote, startsAt).costs.staff.lines },
      account: {
        ledger: ledgerOf(booking),
        comparison: comparePlan(booking),
        actuals: booking.actuals ?? actualsFromPlan(chosen, startsAt),
      },
    }),
  };
}

// ---------- Holds ----------

export type HoldRow = {
  id: string;
  leadId: string;
  name: string;
  package: Package;
  total: number;
  createdAt: string;
  expiresAt: string;
  state: ReturnType<typeof holdState>;
  hoursLeft: number;
  deposit: Hold["deposit"];
  refundDue: boolean;
};

const toHoldRow = (hold: Hold, leads: Lead[]): HoldRow => ({
  id: hold.id, leadId: hold.leadId, name: holdName(hold, leads), package: hold.package, total: hold.quote.total,
  createdAt: hold.createdAt, expiresAt: hold.expiresAt, state: holdState(hold, NOW), hoursLeft: hoursLeft(hold, NOW),
  deposit: hold.deposit, refundDue: refundIsDue(hold, NOW),
});

export async function holdRows(): Promise<HoldRow[]> {
  const { holds, leads } = await store.read();
  return holds.map((hold) => toHoldRow(hold, leads)).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
}

/** Turns a live hold into a booking with the price the customer agreed to. */
export async function bookHold(id: string): Promise<"booked" | "ended" | "needs-approval"> {
  const { bookings, holds, leads, settings } = await store.read();
  const hold = holds.find((item) => item.id === id);
  if (!hold || !isLive(hold)) return "ended";
  const lead = leads.find((item) => item.id === hold.leadId);
  if (lead && !mayGoOut(lead, settings)) return "needs-approval";
  const name = holdName(hold, leads);
  const booking: Booking = {
    id: `B-${201 + bookings.length}`,
    shortName: shorten(name),
    name,
    contact: hold.contact,
    package: hold.package,
    quote: hold.quote,
    startsAt: usualStart[hold.package.type],
    depositPaid: hold.deposit === "paid" ? DEPOSIT : 0,
  };
  const done = await store.bookHold(id, booking, NOW);
  if (done) await store.updateLead(hold.leadId, { status: "Booked" });
  return done ? "booked" : "ended";
}

// ---------- Leads ----------

export type LeadRow = Omit<Lead, "status"> & {
  /** What the list says. A lead whose hold has run out must not keep saying "Holding". */
  status: Lead["status"] | "Paying deposit" | "Hold ended";
  needsReply: boolean;
};

function toLeadRow(lead: Lead, { holds }: Pick<Records, "holds">): LeadRow {
  const own = holds.filter((hold) => hold.leadId === lead.id);
  const current = own.find(isLive);
  let status: LeadRow["status"] = lead.status;
  if (lead.status === "Holding") status = !current ? "Hold ended" : current.deposit === "waiting" ? "Paying deposit" : "Holding";
  return { ...lead, status, needsReply: status === "New" || status === "Hold ended" };
}

/** One price tried for a lead. The what-if route gives the same answer for any other discount or guest count. */
export type TriedQuote = {
  quote: Quote;
  /** Everyone sees whether the quote may go out, and nobody but the people below sees why. */
  approval: ApprovalState;
  /** What the event would earn by the plan. Missing for people who do not see profit. */
  money?: WhatIf;
};

export type LeadDetail = {
  lead: LeadRow;
  hold?: HoldRow;
  dateIsFree: boolean;
  /** The quote as it is saved now. */
  drafted: TriedQuote;
};

function toLeadDetail(lead: Lead, records: Records, person: Person): LeadDetail {
  const { holds, leads, settings } = records;
  const hold = holds.find((item) => item.leadId === lead.id && isLive(item));
  return {
    lead: toLeadRow(lead, records),
    hold: hold && toHoldRow(hold, leads),
    dateIsFree: isFreeOn(lead.package, records),
    drafted: {
      quote: lead.quote,
      approval: approvalState(lead, settings),
      ...(person.seesProfit && { money: whatIf(lead, lead, settings.marginFloorPercent) }),
    },
  };
}

export async function leadDetails(person: Person): Promise<LeadDetail[]> {
  const records = await store.read();
  return records.leads
    .map((lead) => toLeadDetail(lead, records, person))
    .sort((a, b) => b.lead.receivedAt.localeCompare(a.lead.receivedAt));
}

function isFreeOn({ date, space }: Package, { bookings, holds }: Records) {
  return spaceState(space, roomStates(date, takenPackages(bookings), holds, NOW)) === "free";
}

// ---------- Menu counts ----------

export async function menuCounts() {
  const [records, holds] = await Promise.all([store.read(), holdRows()]);
  return {
    leads: records.leads.filter((lead) => toLeadRow(lead, records).needsReply).length,
    holds: holds.filter((hold) => hold.refundDue || (isOpen(hold) && hold.hoursLeft < 24)).length,
  };
}
const isOpen = (hold: HoldRow) => hold.state === "held" || hold.state === "paying";

// ---------- Profit ----------

export const PERIODS = ["finished", "ahead"] as const;
export type Period = (typeof PERIODS)[number];

export type ProfitReport = {
  period: Period;
  total: ProfitSum;
  weekends: (ProfitSum & { friday: string })[];
  types: (ProfitSum & { key: string; label: string })[];
  days: (ProfitSum & { key: string; label: string })[];
  events: EventProfit[];
  /** Kept apart, so that they do not pull down the averages. In none of the sums above. */
  cancelled: EventProfit[];
};

export async function profitReport(period: Period): Promise<ProfitReport> {
  const { bookings } = await store.read();
  const all = bookings
    .filter((booking) => (booking.package.date < TODAY) === (period === "finished"))
    .map(profitOf)
    .sort((a, b) => a.date.localeCompare(b.date));
  const events = all.filter((event) => event.basis !== "cancelled");
  return { period, total: sumUp(events), weekends: byWeekend(events), types: byType(events), days: byDay(events), events, cancelled: all.filter((event) => event.basis === "cancelled") };
}
