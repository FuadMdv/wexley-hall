import { describe, expect, it } from "vitest";
import { minimumSpend, quote, roomPrice } from "@/lib/pricing";
import { pack } from "./helpers";

const line = (q: ReturnType<typeof quote>, label: string) => q.lines.find((l) => l.label === label);

describe("quote", () => {
  it("prices a Saturday wedding in June above the minimum spend", () => {
    const q = quote(pack());
    // Hall 6,800 + plated 9,360 + bar 7,800 + chairs 720 + linen 336 + dance floor 900 + speakers 350
    expect(q.subtotal).toBe(2626600);
    expect(q.service).toBe(343200); // 20% of food and bar only
    expect(q.tax).toBe(Math.round((2626600 + 343200) * 0.0925));
    expect(q.total).toBe(q.subtotal + q.service + q.tax);
    expect(q.perGuest).toBe(Math.round(q.total / 120));
    expect(line(q, "Up to the minimum spend")).toBeUndefined();
  });

  it("adds the missing part of the minimum spend as its own line", () => {
    const q = quote(pack({ guests: 40, menu: "canapes", bar: "none", danceFloor: false }));
    expect(q.subtotal).toBe(1800000);
    expect(q.lines.reduce((sum, l) => sum + l.cents, 0)).toBe(q.subtotal);
    expect(line(q, "Up to the minimum spend")!.cents).toBeGreaterThan(0);
  });

  it("gives a Sunday in January the day price and the winter discount", () => {
    expect(roomPrice("main-hall", "2026-01-18")).toBe(345000); // 4,600 less 25%
    expect(minimumSpend("main-hall", "2026-01-18")).toBe(750000);
    expect(roomPrice("main-hall", "2026-01-18")).toBeLessThan(roomPrice("main-hall", "2026-06-13"));
  });

  it("takes a discount off everything, with service and tax following", () => {
    const q = quote(pack(), 10);
    expect(line(q, "Discount")!.cents).toBe(-262660);
    expect(q.lines.reduce((sum, l) => sum + l.cents, 0)).toBe(q.subtotal);
    expect(q.service).toBe(308880); // 343,200 less 10%
    expect(q.total).toBe(q.subtotal + q.service + q.tax);
  });

  it("charges only the hours after the first six", () => {
    expect(line(quote(pack({ hours: 6 })), "Extra hours")).toBeUndefined();
    expect(line(quote(pack({ hours: 8 })), "Extra hours")!.cents).toBe(90000);
  });

  it("does not charge for things the layout cannot use", () => {
    const q = quote(pack({ layout: "theater", chairs: "standard" }));
    expect(line(q, "Table linen")).toBeUndefined();
    expect(line(q, "Dance floor")).toBeUndefined();
    expect(line(q, "Stage")).toBeDefined();
  });

  it("keeps the lines equal to the subtotal for every guest count", () => {
    for (let guests = 20; guests <= 220; guests++) {
      const q = quote(pack({ guests }));
      expect(q.lines.reduce((sum, l) => sum + l.cents, 0)).toBe(q.subtotal);
    }
  });
});
