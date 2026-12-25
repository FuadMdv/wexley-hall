import { holdEnd, type Hold } from "@/lib/holds";
import { quote } from "@/lib/pricing";
import { suggestPackage } from "@/lib/suggest";
import { actualsFromPlan, type Actuals } from "@/lib/server/costs";
import type { Booking } from "@/lib/server/records";
import type { Package } from "@/lib/venue";

export const pack = (change: Partial<Package> = {}): Package => ({
  ...suggestPackage({ type: "wedding", date: "2026-06-13", guests: 120, space: "main-hall" }),
  ...change,
});

export const holdFor = (id: string, change: Partial<Package> = {}, from = new Date("2026-06-02T10:00:00-05:00")): Hold => ({
  id, token: `token-${id}`, package: pack(change), quote: quote(pack(change)), contact: { name: "Test", email: "test@mail.example" },
  leadId: "L-1", createdAt: from.toISOString(), expiresAt: holdEnd(from), deposit: "paid",
});

export const bookingFor = (change: Partial<Package> = {}, facts: Partial<Booking> = {}): Booking => ({
  id: "B-1", shortName: "Test", name: "Test", contact: { name: "Test", email: "test@mail.example" },
  package: pack(change), quote: quote(pack(change)), startsAt: "17:00", depositPaid: 50000, ...facts,
});

/** The plan came true, except for what the test changes. */
export const wentLike = (booking: Booking, change: Partial<Actuals> = {}): Booking => ({
  ...booking, actuals: { ...actualsFromPlan(booking.package, booking.startsAt), ...change },
});
