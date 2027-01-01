/**
 * The demo stands still on one day. A company works with the real time. The browser does not know the server's settings,
 * so the root layout writes `data-clock="real"` on the page for it.
 */
export const hasRealClock = () =>
  typeof document === "undefined" ? Boolean(process.env.COMPANY_DATABASE_URL) : document.documentElement.dataset.clock === "real";

/** The attribute for `<html>`. */
export const clockAttribute = () => ({ "data-clock": hasRealClock() ? "real" : undefined });

const formats = new Map<string, Intl.DateTimeFormat>();

/** The clock on the wall in this time zone: "2026-12-18T10:30:00". */
export function wallTime(timeZone: string, at = new Date()) {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "medium" });
    formats.set(timeZone, format);
  }
  return format.format(at).replace(" ", "T");
}
