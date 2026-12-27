import { describe, expect, it } from "vitest";
import { costLines, incomeLines } from "@/components/office/eventLines";
import { officeHome } from "@/lib/server/home";
import { profitReport } from "@/lib/server/office";
import { people } from "@/lib/server/people";
import { profitOf } from "@/lib/server/profit";
import { seedRecords } from "@/lib/server/seed";
import { byWeek, stackWeek } from "@/lib/weeks";

const [nora, , ruth] = people;

describe("the account of an event", () => {
  it("adds up line by line for every event", () => {
    const sum = (lines: { cents: number }[]) => lines.reduce((all, line) => all + line.cents, 0);
    for (const event of seedRecords().bookings.map(profitOf)) {
      expect(sum(incomeLines(event.income)), event.name).toBe(event.totalIncome);
      expect(sum(costLines(event.costs)), event.name).toBe(event.totalCosts);
      expect(event.totalIncome - event.totalCosts).toBe(event.profit);
    }
  });
});

describe("the year by week", () => {
  it("keeps the weeks without events", () => {
    const weeks = byWeek([{ date: "2026-05-01" }, { date: "2026-05-03" }, { date: "2026-05-16" }]);
    expect(weeks.map(({ monday, events }) => [monday, events.length])).toEqual([["2026-04-27", 2], ["2026-05-04", 0], ["2026-05-11", 1]]);
    expect(byWeek([])).toEqual([]);
  });
  it("stacks the events of a week, and losses the other way", () => {
    const stack = stackWeek([{ profit: 4000 }, { profit: -1000 }, { profit: 3000 }]);
    expect(stack.map(({ from, to }) => [from, to])).toEqual([[0, 4000], [0, -1000], [4000, 7000]]);
  });
});

describe("the home", () => {
  it("lists every booked event that is still to come, the nearest first", async () => {
    const [{ evenings }, ahead] = await Promise.all([officeHome(nora), profitReport("ahead")]);
    expect(evenings.map(({ id }) => id).toSorted()).toEqual(ahead.events.map(({ id }) => id).toSorted());
    expect(evenings.reduce((sum, { profit }) => sum + profit, 0)).toBe(ahead.total.profit);
    const dates = evenings.map((evening) => evening.package.date);
    expect(dates).toEqual(dates.toSorted());
  });
  it("shows the owner the quotes that wait for the owner's word", async () => {
    const waiting = async (person: typeof nora) => (await officeHome(person)).quotes.map(({ drafted }) => drafted.approval);
    expect(await waiting(nora)).toEqual(["not-needed"]);
    expect(await waiting(ruth)).toEqual(["not-needed", "asked"]);
  });
});
