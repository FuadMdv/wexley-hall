import { describe, expect, it } from "vitest";
import { roomStates, spaceState } from "@/lib/availability";
import { holdState, hoursLeft, paymentEnd, refundIsDue } from "@/lib/holds";
import { memoryStore } from "@/lib/server/store";
import type { Booking } from "@/lib/server/records";
import { holdFor, pack } from "./helpers";

const now = new Date("2026-06-02T10:00:00-05:00");
const after = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
const empty = () => memoryStore({ bookings: [], holds: [], leads: [], settings: { marginFloorPercent: 0 } });
const waiting = (id: string) => ({ ...holdFor(id), deposit: "waiting" as const, expiresAt: paymentEnd(now) });

describe("a hold", () => {
  it("ends after exactly 72 hours", () => {
    const hold = holdFor("a");
    expect(holdState(hold, after(71.99))).toBe("held");
    expect(holdState(hold, after(72))).toBe("expired");
    expect(hoursLeft(hold, after(70))).toBe(2);
  });

  it("frees the room when it ends, and the deposit is due back", () => {
    const hold = holdFor("a");
    expect(roomStates("2026-06-13", [], [hold], after(1))["main-hall"]).toBe("held");
    expect(roomStates("2026-06-13", [], [hold], after(72))["main-hall"]).toBe("free");
    expect(refundIsDue(hold, after(72))).toBe(true);
    expect(refundIsDue({ ...hold, deposit: "refunded" }, after(72))).toBe(false);
  });
});

describe("whole venue", () => {
  it("is taken as soon as one room is taken", () => {
    const states = roomStates("2026-06-13", [pack({ space: "loft", guests: 60 })], [], now);
    expect(states).toEqual({ "main-hall": "free", loft: "booked", courtyard: "free" });
    expect(spaceState("whole", states)).toBe("booked");
  });
  it("takes every room", () => {
    const states = roomStates("2026-06-13", [], [holdFor("a", { space: "whole", guests: 260 })], now);
    expect(Object.values(states)).toEqual(["held", "held", "held"]);
  });
});

describe("the store", () => {
  it("lets only one of two holds win when they arrive together", async () => {
    const store = empty();
    const results = await Promise.all([store.placeHold(holdFor("a"), now), store.placeHold(holdFor("b", { space: "whole", guests: 200 }), now)]);
    expect(results).toEqual([true, false]);
    expect((await store.read()).holds).toHaveLength(1);
  });

  it("starts the 72 hours when the deposit arrives, and counts a repeated payment once", async () => {
    const store = empty();
    await store.placeHold(waiting("a"), now);
    const paid = await store.payDeposit("token-a", "pi_1", after(0.2));
    expect(paid!.expiresAt).toBe(after(72.2).toISOString());
    const again = await store.payDeposit("token-a", "pi_1", after(5));
    expect(again!.expiresAt).toBe(paid!.expiresAt);
  });

  it("does not take the date back when a late payment finds it held by someone else", async () => {
    const store = empty();
    await store.placeHold(waiting("a"), now);
    await store.placeHold(holdFor("b", {}, after(1)), after(1));
    const late = await store.payDeposit("token-a", "pi_1", after(2));
    expect(holdState(late!, after(2))).toBe("expired");
    expect(refundIsDue(late!, after(2))).toBe(true);
  });

  it("books a live hold once and never an expired one", async () => {
    const store = empty();
    await store.placeHold(holdFor("a"), now);
    const booking = { id: "B-1", package: pack() } as Booking;
    expect(await store.bookHold("a", booking, after(80))).toBe(false);
    expect(await store.bookHold("a", booking, now)).toBe(true);
    expect(await store.bookHold("a", booking, now)).toBe(false);
    expect((await store.read()).bookings).toHaveLength(1);
  });
});
