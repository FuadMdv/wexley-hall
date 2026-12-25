import { describe, expect, it } from "vitest";
import { quote } from "@/lib/pricing";
import { planCatering } from "@/lib/server/costs";
import { comparePlan, incomeOf, ledgerOf, plannedLedger, totalOf } from "@/lib/server/ledger";
import { seedRecords } from "@/lib/server/seed";
import { minutesBetween, planShifts, staffCost, type Shift } from "@/lib/server/staffing";
import { breakEven, isBelowFloor, largestDiscount } from "@/lib/server/whatIf";
import { bookingFor, pack, wentLike } from "./helpers";

const server = (from: string, to: string, people = 1): Shift => ({ role: "server", people, from, to });
const costOf = (shift: Shift, startsAt = "17:00", minutes = 360) => staffCost([shift], startsAt, minutes);

describe("staff", () => {
  it("pays overtime from the first minute after ten hours, and not at ten", () => {
    // 10 h at $28.50 = $285, with 12% payroll taxes
    expect(costOf(server("12:00", "22:00"))).toMatchObject({ regularPay: 28500, overtimePay: 0, payroll: 3420, total: 31920 });
    expect(costOf(server("12:00", "22:01")).overtimePay).toBeGreaterThan(0);
    // The eleventh hour costs $42.75
    expect(costOf(server("12:00", "23:00"))).toMatchObject({ regularPay: 28500, overtimePay: 4275, overtimeCents: 4788 });
  });

  it("counts a shift through midnight as one shift", () => {
    expect(minutesBetween("15:00", "02:00")).toBe(11 * 60);
    expect(costOf(server("15:00", "02:00")).total).toBe(costOf(server("09:00", "20:00")).total);
  });

  it("splits a shift into setup, event and teardown", () => {
    const [through] = costOf(server("15:00", "01:00"), "17:00", 420).lines; // the event ends at midnight
    expect(through).toMatchObject({ setupHours: 2, eventHours: 7, teardownHours: 1, hours: 10 });
    const [cleaner] = costOf(server("00:30", "02:00"), "17:00", 420).lines;
    expect(cleaner).toMatchObject({ setupHours: 0, eventHours: 0, teardownHours: 1.5 });
  });

  it("plans whole people, and nobody to serve for zero guests", () => {
    expect(planShifts(pack({ guests: 121 }), "17:00").find((shift) => shift.role === "server")!.people).toBe(13);
    expect(planShifts(pack({ guests: 0 }), "17:00").map((shift) => shift.role)).toEqual(["captain"]);
  });
});

describe("catering", () => {
  const meals = (guests: number) => planCatering(pack({ guests, menu: "buffet", bar: "none" })).plan!.mealsOrdered;
  it("adds the waste allowance and rounds up to whole meals", () => {
    expect(meals(100)).toBe(112);
    expect(meals(101)).toBe(114); // 113.12
  });
  it("orders the kitchen's minimum for a small party", () => {
    expect(meals(20)).toBe(meals(50));
    expect(meals(51)).toBeGreaterThan(meals(50));
  });
  it("adds up: served, below the minimum and waste are the food", () => {
    for (const guests of [0, 20, 50, 133]) {
      const { food, plan } = planCatering(pack({ guests }));
      expect(plan!.served + plan!.belowMinimum + plan!.waste).toBe(food);
    }
  });
});

describe("the ledger", () => {
  it("counts half of the service charge as income, and tax, gratuity and deposit as nobody's profit", () => {
    const q = quote(pack());
    const ledger = ledgerOf(bookingFor());
    expect(ledger.totalIncome).toBe(q.subtotal + q.service / 2);
    expect(ledger.passThrough).toEqual({ salesTax: q.tax, gratuity: q.service / 2, refundableDeposit: 50000 });
    expect(ledger.totalIncome + ledger.passThrough.salesTax + ledger.passThrough.gratuity).toBe(q.total);
    expect(ledgerOf(bookingFor({}, { depositPaid: 0 })).profit).toBe(ledger.profit);
  });

  it("loses no cent of the service charge to rounding", () => {
    for (let percent = 0; percent <= 40; percent++) {
      const q = quote(pack({ guests: 133, menu: "canapes" }), percent);
      const ledger = plannedLedger(pack({ guests: 133, menu: "canapes" }), q);
      expect(totalOf(incomeOf(q)) + ledger.passThrough.gratuity).toBe(q.subtotal + q.service);
    }
  });

  it("keeps the share of fixed costs out of the contribution", () => {
    const { costs, contribution, profit, totalIncome, directCosts, totalCosts } = ledgerOf(bookingFor());
    expect(contribution).toBe(totalIncome - costs.staff.total - costs.catering.total - costs.venue.total);
    expect(contribution - profit).toBe(costs.fixed.total);
    expect(totalCosts).toBe(directCosts + costs.fixed.total);
    expect(costs.fixed.total).toBe(costs.fixed.hourly * 10); // 6 hours of event, 4 around it
  });

  it("does not divide by zero guests", () => {
    const nobody = ledgerOf(wentLike(bookingFor(), { guests: 0 }));
    expect(nobody.profitPerGuest).toBeNull();
    expect(nobody.profitPerHallHour).not.toBeNull();
    const empty = plannedLedger(pack({ guests: 0 }), quote(pack({ guests: 0 })));
    expect(empty.costs.catering.food).toBe(planCatering(pack({ guests: 30 })).food); // the kitchen's minimum
    expect(Number.isFinite(empty.profit)).toBe(true);
    expect(quote(pack({ guests: 0 })).perGuest).toBe(0);
  });

  it("counts hall hours through midnight", () => {
    const late = wentLike(bookingFor({}, { startsAt: "19:00" }), { endedAt: "02:30" });
    expect(ledgerOf(late).hallHours).toBe(11.5);
  });

  it("leaves a cancelled event its fee and its lost bills, and nothing else", () => {
    const ledger = ledgerOf(bookingFor({}, { cancelled: { on: "2026-05-20", feeKept: 480000, food: 186000, hired: 24000 } }));
    expect(ledger).toMatchObject({ basis: "cancelled", totalIncome: 480000, totalCosts: 210000, profit: 270000, hallHours: 0, profitPerHallHour: null, profitPerGuest: null });
    expect(ledger.passThrough).toEqual({ salesTax: 0, gratuity: 0, refundableDeposit: 0 });
  });
});

describe("plan against reality", () => {
  it("finds no gap when the plan came true", () => {
    expect(comparePlan(wentLike(bookingFor()))).toMatchObject({ gap: 0, reasons: [] });
    expect(comparePlan(bookingFor())).toBeNull();
  });

  it("explains every cent of the gap, for every finished event", () => {
    for (const booking of seedRecords().bookings) {
      const comparison = comparePlan(booking);
      if (!comparison) continue;
      expect(comparison.reasons.reduce((sum, reason) => sum + reason.cents, 0), booking.name).toBe(comparison.gap);
      expect(ledgerOf(booking).profit - comparison.planned.profit).toBe(comparison.gap);
    }
  });

  it("parts more guests from a dearer kitchen", () => {
    const booking = bookingFor();
    const plan = planCatering(pack({ guests: 130 }));
    const reasons = comparePlan(wentLike(booking, { guests: 130, food: plan.food + 10000, drinks: plan.drinks }))!.reasons;
    expect(reasons).toEqual([
      expect.objectContaining({ key: "guests", cents: planCatering(pack()).total - plan.total }),
      expect.objectContaining({ key: "catering", cents: -10000 }),
    ]);
  });

  it("names overtime apart from regular hours", () => {
    const booking = bookingFor();
    const { shifts } = wentLike(booking).actuals!;
    const longer = shifts.map((shift) => (shift.role === "captain" ? { ...shift, to: "02:00" } : shift)); // 10 h planned, 11 worked
    expect(comparePlan(wentLike(booking, { shifts: longer }))!.reasons).toEqual([expect.objectContaining({ key: "overtime", cents: -6888 })]); // $41 x 1.5 + 12%
  });
});

describe("before the quote goes out", () => {
  const seminar = pack({ type: "conference", date: "2026-07-16", space: "loft", guests: 90, layout: "theater", hours: 8, menu: "buffet", bar: "soft", barHours: 6, linens: false, danceFloor: false, stage: true, sound: "projector", chairs: "standard" });
  const profitAt = (guests: number) => plannedLedger({ ...seminar, guests }, quote({ ...seminar, guests })).profit;

  it("finds the guest count from which the event pays for itself", () => {
    const { guests, capacity } = breakEven(seminar);
    expect(profitAt(guests! - 1)).toBeLessThan(0);
    for (let count = guests!; count <= capacity; count++) expect(profitAt(count)).toBeGreaterThanOrEqual(0);
  });

  it("says so when even a full room loses money", () => {
    expect(breakEven(seminar, 40)).toMatchObject({ guests: null });
  });

  it("finds the largest discount that stays on the floor", () => {
    const most = largestDiscount(pack(), 15)!;
    const margin = (percent: number) => plannedLedger(pack(), quote(pack(), percent)).margin!;
    expect(margin(most)).toBeGreaterThanOrEqual(0.15);
    expect(margin(most + 1)).toBeLessThan(0.15);
    expect(largestDiscount(seminar, 60)).toBeNull();
  });

  it("lets a quote exactly on the floor pass", () => {
    expect(isBelowFloor({ profit: 1500, totalIncome: 10000 }, 15)).toBe(false);
    expect(isBelowFloor({ profit: 1499, totalIncome: 10000 }, 15)).toBe(true);
    expect(isBelowFloor({ profit: 0, totalIncome: 0 }, 0)).toBe(true);
  });
});

describe("the sample year", () => {
  const { bookings } = seedRecords();
  const named = (short: string) => bookings.find((booking) => booking.shortName === short)!;
  it("has a big wedding that earns less an hour than a small board day", () => {
    const wedding = ledgerOf(named("Everett Diaz")), day = ledgerOf(named("Harlow"));
    expect(wedding.totalIncome).toBeGreaterThan(day.totalIncome * 4);
    expect(wedding.profit).toBeGreaterThan(0);
    expect(wedding.profitPerHallHour!).toBeLessThan(day.profitPerHallHour!);
  });
  it("has one event that overtime turned into a loss", () => {
    const { planned, reasons } = comparePlan(named("Trailhead"))!;
    const { profit } = ledgerOf(named("Trailhead"));
    expect(planned.profit).toBeGreaterThan(0);
    expect(profit).toBeLessThan(0);
    expect(reasons[0].key).toBe("overtime");
    expect(profit - reasons[0].cents).toBeGreaterThan(0); // everything else alone would not have done it
  });
  it("gives the hall of a cancelled wedding to the next customer", async () => {
    const { monthOffers } = await import("@/lib/server/public");
    const { calendarMonth, profitReport } = await import("@/lib/server/office");
    const { people } = await import("@/lib/server/people");
    const day = (await monthOffers("2026-06", 100, "seated")).find((item) => item.date === named("Marlow Reed").package.date)!;
    expect(day.spaces.find((space) => space.space === "main-hall")!.state).toBe("held"); // by Abbott and Nakamura, not booked
    expect((await calendarMonth("2026-06", people[0])).entries.some((entry) => entry.name === "Marlow and Reed")).toBe(false);
    const report = await profitReport("ahead");
    expect(report.cancelled.map((event) => event.name)).toEqual(["Marlow and Reed"]);
    expect(report.events.some((event) => event.basis === "cancelled")).toBe(false);
  });
});
