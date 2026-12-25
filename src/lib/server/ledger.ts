import type { IncomeGroup, Quote } from "../pricing";
import type { Package } from "../venue";
import { finalCosts, planCatering, plannedCosts, type EventCosts } from "./costs";
import type { Booking } from "./records";
import { addMinutes, usualStart } from "./staffing";

/** Half of the service charge is a gratuity: it is handed to the event team in full and is never the venue's income. */
const gratuityPercent = 50;

export type Income = Record<IncomeGroup | "service" | "extras" | "cancellation", number>;

export type Ledger = {
  basis: "planned" | "final" | "cancelled";
  guests: number;
  income: Income;
  totalIncome: number;
  /** Money that goes through the venue's account and is not its own. It is in no total here. */
  passThrough: { salesTax: number; gratuity: number; refundableDeposit: number };
  costs: EventCosts;
  /** Staff, catering and venue: money this event alone makes the venue spend. */
  directCosts: number;
  /** What is left after direct costs. It answers "is this event better than an empty hall?". */
  contribution: number;
  contributionMargin: number | null;
  totalCosts: number;
  /** Contribution less the event's share of fixed costs. */
  profit: number;
  margin: number | null;
  hallHours: number;
  profitPerHallHour: number | null;
  profitPerGuest: number | null;
};

export const totalOf = (parts: Record<string, number>) => Object.values(parts).reduce((sum, cents) => sum + cents, 0);
const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);
const each = (cents: number, count: number) => (count > 0 ? Math.round(cents / count) : null);

const gratuityOf = (quote: Quote) => Math.round((quote.service * gratuityPercent) / 100);

const noIncome: Income = { rooms: 0, catering: 0, bar: 0, rentals: 0, discount: 0, service: 0, extras: 0, cancellation: 0 };
export function incomeOf(quote: Quote): Income {
  const income = { ...noIncome, service: quote.service - gratuityOf(quote) };
  for (const line of quote.lines) income[line.group] += line.cents;
  return income;
}

function makeLedger(facts: Pick<Ledger, "basis" | "guests" | "income" | "passThrough" | "costs">): Ledger {
  const { income, costs, guests } = facts;
  const totalIncome = totalOf(income);
  const directCosts = costs.staff.total + costs.catering.total + costs.venue.total;
  const contribution = totalIncome - directCosts;
  const profit = contribution - costs.fixed.total;
  const { hallHours } = costs.fixed;
  return {
    ...facts, totalIncome, directCosts, contribution, contributionMargin: share(contribution, totalIncome),
    totalCosts: directCosts + costs.fixed.total, profit, margin: share(profit, totalIncome),
    hallHours, profitPerHallHour: each(profit, hallHours), profitPerGuest: each(profit, guests),
  };
}

const passThroughOf = (quote: Quote, refundableDeposit: number) => ({ salesTax: quote.tax, gratuity: gratuityOf(quote), refundableDeposit });

/** An event by the plan. A lead has no start time yet, so the usual one is used. */
export function plannedLedger(p: Package, quote: Quote, startsAt = usualStart[p.type], deposit = 0): Ledger {
  return makeLedger({ basis: "planned", guests: p.guests, income: incomeOf(quote), passThrough: passThroughOf(quote, deposit), costs: plannedCosts(p, startsAt) });
}

/** Only the fee we kept and what could not be sent back. The hall was free again, so it carries no fixed costs. */
function cancelledLedger({ feeKept, food, hired }: NonNullable<Booking["cancelled"]>): Ledger {
  return makeLedger({
    basis: "cancelled", guests: 0, income: { ...noIncome, cancellation: feeKept },
    passThrough: { salesTax: 0, gratuity: 0, refundableDeposit: 0 },
    costs: {
      staff: { lines: [], regularPay: 0, overtimePay: 0, payroll: 0, overtimeCents: 0, total: 0 },
      catering: { food, drinks: 0, total: food },
      venue: { cleaning: 0, utilities: 0, wear: 0, hired, total: hired },
      fixed: { hallHours: 0, hourly: 0, total: 0 },
    },
  });
}

/** What the event earns as far as we know today: the real numbers when they are in, the plan until then. */
export function ledgerOf({ package: p, quote, startsAt, depositPaid, actuals, cancelled }: Booking): Ledger {
  if (cancelled) return cancelledLedger(cancelled);
  if (!actuals) return plannedLedger(p, quote, startsAt, depositPaid);
  return makeLedger({
    basis: "final", guests: actuals.guests, income: { ...incomeOf(quote), extras: actuals.extrasBilled },
    passThrough: passThroughOf(quote, depositPaid), costs: finalCosts(p, startsAt, actuals),
  });
}

// ---------- Plan against reality ----------

export type GapReason = {
  key: "guests" | "catering" | "overtime" | "staffing" | "venue" | "hall-time" | "extras";
  label: string;
  /** Above zero it helped the profit, below zero it hurt. */
  cents: number;
  detail: string;
};
export type Comparison = {
  planned: Ledger;
  gap: number;
  /** The biggest first. Together they are exactly the gap. */
  reasons: GapReason[];
};

const count = (n: number, one: string) => `${Number(n.toFixed(2))} ${n === 1 ? one : `${one}s`}`;
const teamHours = ({ staff }: EventCosts, key: "hours" | "overtimeHours") => staff.lines.reduce((sum, line) => sum + line.people * line[key], 0);
const regularHours = (costs: EventCosts) => teamHours(costs, "hours") - teamHours(costs, "overtimeHours");
const regularCost = ({ staff }: EventCosts) => staff.total - staff.overtimeCents;

/** Null until the event has its real numbers. */
export function comparePlan(booking: Booking): Comparison | null {
  const { package: p, quote, startsAt, depositPaid, actuals, cancelled } = booking;
  if (!actuals || cancelled) return null;
  const planned = plannedLedger(p, quote, startsAt, depositPaid);
  const final = ledgerOf(booking);
  const plan = planned.costs;
  const real = final.costs;
  // What food and drinks should have cost for the people who came. It parts "more guests" from "a dearer kitchen".
  const forRealGuests = planCatering({ ...p, guests: actuals.guests }).total;

  const reasons: GapReason[] = [
    { key: "guests", label: "Guests", cents: plan.catering.total - forRealGuests, detail: `${actuals.guests} came, ${p.guests} were agreed` },
    { key: "catering", label: "Food and drinks", cents: forRealGuests - real.catering.total, detail: `The bill against the plan for ${count(actuals.guests, "guest")}` },
    { key: "overtime", label: "Overtime", cents: plan.staff.overtimeCents - real.staff.overtimeCents, detail: `${count(teamHours(real, "overtimeHours"), "hour")} for the whole team, ${count(teamHours(plan, "overtimeHours"), "hour")} planned` },
    { key: "staffing", label: "Regular staff hours", cents: regularCost(plan) - regularCost(real), detail: `${count(regularHours(real), "hour")} for the whole team, ${count(regularHours(plan), "hour")} planned` },
    { key: "venue", label: "Venue and hired items", cents: plan.venue.total - real.venue.total, detail: "Cleaning, power, wear and hired items against the plan" },
    { key: "hall-time", label: "Time in the hall", cents: plan.fixed.total - real.fixed.total, detail: `Ended at ${actuals.endedAt}, planned for ${addMinutes(startsAt, p.hours * 60)}` },
    { key: "extras", label: "Billed on top", cents: actuals.extrasBilled, detail: "Extra guests or hours on the last invoice" },
  ];
  return {
    planned, gap: final.profit - planned.profit,
    reasons: reasons.filter((reason) => reason.cents !== 0).sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents)),
  };
}
