import { addMonths, monthOf } from "./dates";

type Money = { date: string; totalIncome: number; profit: number };
export type MonthMoney<Event> = { month: string; income: number; profit: number; events: Event[] };

/** The events of each month in order. A month without events stays in, so the year has no holes. */
export function byMonth<Event extends Money>(events: Event[]): MonthMoney<Event>[] {
  const days = events.map((event) => event.date).sort();
  if (days.length === 0) return [];
  const months: MonthMoney<Event>[] = [];
  for (let month = monthOf(days[0]); month <= monthOf(days[days.length - 1]); month = addMonths(month, 1)) {
    const own = events.filter((event) => monthOf(event.date) === month);
    months.push({
      month, events: own,
      income: own.reduce((sum, event) => sum + event.totalIncome, 0),
      profit: own.reduce((sum, event) => sum + event.profit, 0),
    });
  }
  return months;
}
