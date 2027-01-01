import { hasRealClock, wallTime } from "@/company/clock";
import { addMonths, monthOf } from "./dates";

/** The demo is built around one morning, so its "now" never moves: Tuesday, June 2, 2026, 10:00 in Nashville. */
export const NOW = new Date("2026-06-02T10:00:00-05:00");
export const TODAY = "2026-06-02";
export const TIME_ZONE = "America/Chicago";

export const now = () => (hasRealClock() ? new Date() : NOW);
export const today = () => wallTime(TIME_ZONE, now()).slice(0, 10);
/** Bookings are taken up to the end of this month. */
export const lastMonth = () => addMonths(monthOf(today()), 11);

export function greeting() {
  const hour = Number(wallTime(TIME_ZONE, now()).slice(11, 13));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}
