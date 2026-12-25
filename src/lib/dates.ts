/** Event days are plain "YYYY-MM-DD" strings. They have no time zone, so they are read as UTC everywhere. */
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const asDay = (date: Date) => date.toISOString().slice(0, 10);

export type DayKind = "saturday" | "friday" | "sunday" | "weekday";

/** 0 is Monday, 6 is Sunday. */
export const weekdayIndex = (day: string) => (asDate(day).getUTCDay() + 6) % 7;

export function dayKind(day: string): DayKind {
  return (["weekday", "weekday", "weekday", "weekday", "friday", "saturday", "sunday"] as const)[weekdayIndex(day)];
}

export function addDays(day: string, count: number) {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + count);
  return asDay(date);
}

export const monthOf = (day: string) => day.slice(0, 7);

export function addMonths(month: string, count: number) {
  const date = asDate(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return monthOf(asDay(date));
}

/** Full weeks, Monday to Sunday, that cover the month. */
export function weeksOf(month: string): string[][] {
  const first = `${month}-01`;
  const weeks: string[][] = [];
  for (let monday = addDays(first, -weekdayIndex(first)); monday < `${addMonths(month, 1)}-01`; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  }
  return weeks;
}

const dayFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  return (day: string) => format.format(asDate(day));
};
export const longDay = dayFormat({ weekday: "long", month: "long", day: "numeric" });
/** For a large title: the month and its day stay on one line. */
export const titleDay = (day: string) => longDay(day).replace(/ (?=\d)/, "\u00a0");
export const fullDay = dayFormat({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
export const shortDay = dayFormat({ weekday: "short", month: "short", day: "numeric" });
export const dayAndMonth = dayFormat({ month: "long", day: "numeric" });
export const monthDay = dayFormat({ month: "short", day: "numeric" });
const monthFormat = dayFormat({ month: "long", year: "numeric" });
export const monthName = (month: string) => monthFormat(`${month}-01`);

const momentFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago",
});
/** A moment such as a hold's end, in Nashville time: "Fri, Jun 5, 10:00 AM". */
export const moment = (iso: string) => momentFormat.format(new Date(iso));
