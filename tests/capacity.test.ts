import { expect, it } from "vitest";
import { guestsByRoom, packageSchema } from "@/lib/venue";
import { suggestPackage } from "@/lib/suggest";
import { pack } from "./helpers";

it("refuses 230 seated guests in the Main Hall and takes 220", () => {
  expect(packageSchema.safeParse(pack({ guests: 230 })).success).toBe(false);
  expect(packageSchema.safeParse(pack({ guests: 220 })).success).toBe(true);
  expect(packageSchema.safeParse(pack({ guests: 230, layout: "cocktail" })).success).toBe(true);
});

it("reads a package back from an address", () => {
  const fromAddress = Object.fromEntries(Object.entries(pack()).map(([key, value]) => [key, String(value)]));
  expect(packageSchema.parse(fromAddress)).toEqual(pack());
});

it("refuses a bar that is open longer than the event", () => {
  expect(packageSchema.safeParse(pack({ hours: 4, barHours: 5 })).success).toBe(false);
});

it("suggests the smallest room that fits", () => {
  const event = { type: "company-dinner", date: "2026-06-26" } as const;
  expect(suggestPackage({ ...event, guests: 80 }).space).toBe("loft");
  expect(suggestPackage({ ...event, guests: 81 }).space).toBe("courtyard");
  expect(suggestPackage({ ...event, guests: 230 }).space).toBe("whole");
  expect(suggestPackage({ ...event, guests: 450 }).layout).toBe("cocktail");
});

it("fills the Main Hall first when the whole venue is booked", () => {
  expect(guestsByRoom("whole", "seated", 260).map((r) => r.guests)).toEqual([220, 40, 0]);
});
