import { addDays, weekdayIndex } from "./dates";

export const mondayOf = (day: string) => addDays(day, -weekdayIndex(day));

/** The events week by week, in the order of their days. Weeks without events keep their place: an empty week is a finding too. */
export function byWeek<Item extends { date: string }>(events: Item[]): { monday: string; events: Item[] }[] {
  if (events.length === 0) return [];
  const last = mondayOf(events[events.length - 1].date);
  const weeks: { monday: string; events: Item[] }[] = [];
  for (let monday = mondayOf(events[0].date); monday <= last; monday = addDays(monday, 7)) {
    weeks.push({ monday, events: events.filter((event) => mondayOf(event.date) === monday) });
  }
  return weeks;
}

export type Placed<Item> = { item: Item; from: number; to: number };

/** The items of one week on top of each other, in cents from the zero line: profits up, losses down. */
export function stackWeek<Item extends { profit: number }>(items: Item[]): Placed<Item>[] {
  let [up, down] = [0, 0];
  return items.map((item) => {
    if (item.profit < 0) return { item, from: down, to: (down += item.profit) };
    return { item, from: up, to: (up += item.profit) };
  });
}
