import { describe, expect, it } from "vitest";
import { TODAY } from "@/lib/clock";
import { byDay, byType, byWeekend, profitOf, sumUp, weekendOf } from "@/lib/server/profit";
import { seedRecords } from "@/lib/server/seed";

const events = seedRecords().bookings.filter((b) => b.package.date < TODAY && !b.cancelled).map(profitOf);

describe("the period", () => {
  it("splits into types and into days without losing a cent", () => {
    const all = sumUp(events);
    for (const rows of [byType(events), byDay(events)]) {
      expect(rows.reduce((sum, row) => sum + row.profit, 0)).toBe(all.profit);
      expect(rows.reduce((sum, row) => sum + row.events, 0)).toBe(all.events);
    }
    const weekends = byWeekend(events).reduce((sum, row) => sum + row.profit, 0);
    expect(weekends + byDay(events).find((row) => row.key === "weekday")!.profit).toBe(all.profit);
  });
  it("keeps empty weekends in the list", () => {
    expect(byWeekend(events).find((w) => w.friday === "2026-04-03")).toMatchObject({ events: 0, profit: 0 });
  });
  it("puts Friday, Saturday and Sunday in one weekend and Thursday in none", () => {
    expect(["2026-06-12", "2026-06-13", "2026-06-14"].map(weekendOf)).toEqual(["2026-06-12", "2026-06-12", "2026-06-12"]);
    expect(weekendOf("2026-06-11")).toBeNull();
  });
});
