import { addDays, dayKind, weekdayIndex, type DayKind } from "../dates";
import { EVENT_TYPES, eventTypeNames, type EventType } from "../venue";
import { inFourFigures, type Costs } from "./costs";
import { ledgerOf, type Ledger } from "./ledger";
import type { Booking } from "./records";

/** One event as a row of the profit report. The full account of it is its ledger. */
export type EventProfit = Pick<
  Ledger,
  "basis" | "guests" | "income" | "totalIncome" | "contribution" | "totalCosts" | "profit" | "margin" | "hallHours" | "profitPerHallHour" | "profitPerGuest"
> & {
  id: string;
  name: string;
  type: EventType;
  date: string;
  costs: Costs;
  /** False while the costs are still the plan. */
  costsAreFinal: boolean;
};

export function profitOf(booking: Booking): EventProfit {
  const { basis, guests, income, totalIncome, contribution, costs, totalCosts, profit, margin, hallHours, profitPerHallHour, profitPerGuest } = ledgerOf(booking);
  return {
    id: booking.id, name: booking.name, type: booking.package.type, date: booking.package.date,
    basis, costsAreFinal: basis !== "planned", guests, income, totalIncome, contribution,
    costs: inFourFigures(costs), totalCosts, profit, margin, hallHours, profitPerHallHour, profitPerGuest,
  };
}

export type ProfitSum = { events: number; totalIncome: number; totalCosts: number; contribution: number; profit: number; hallHours: number };
export function sumUp(events: EventProfit[]): ProfitSum {
  const add = (key: Exclude<keyof ProfitSum, "events">) => events.reduce((sum, event) => sum + event[key], 0);
  return { events: events.length, totalIncome: add("totalIncome"), totalCosts: add("totalCosts"), contribution: add("contribution"), profit: add("profit"), hallHours: add("hallHours") };
}

/** Friday that starts the weekend, or null for Monday to Thursday. */
export function weekendOf(day: string) {
  const index = weekdayIndex(day);
  return index < 4 ? null : addDays(day, 4 - index);
}

/** Every weekend from the first event to the last one. Empty weekends stay in, because an empty weekend is the finding. */
export function byWeekend(events: EventProfit[]) {
  const fridays = events.map((event) => weekendOf(event.date)).filter((friday) => friday !== null).sort();
  if (fridays.length === 0) return [];
  const weekends = [];
  for (let friday = fridays[0]; friday <= fridays[fridays.length - 1]; friday = addDays(friday, 7)) {
    weekends.push({ friday, ...sumUp(events.filter((event) => weekendOf(event.date) === friday)) });
  }
  return weekends;
}

export function byType(events: EventProfit[]) {
  return EVENT_TYPES.map((type) => ({ key: type, label: eventTypeNames[type], ...sumUp(events.filter((event) => event.type === type)) }))
    .filter((row) => row.events > 0)
    .sort((a, b) => b.profit / b.events - a.profit / a.events);
}

const dayGroups: { key: DayKind; label: string }[] = [
  { key: "friday", label: "Friday" }, { key: "saturday", label: "Saturday" }, { key: "sunday", label: "Sunday" }, { key: "weekday", label: "Monday to Thursday" },
];
export function byDay(events: EventProfit[]) {
  return dayGroups
    .map(({ key, label }) => ({ key, label, ...sumUp(events.filter((event) => dayKind(event.date) === key)) }))
    .filter((row) => row.events > 0);
}
