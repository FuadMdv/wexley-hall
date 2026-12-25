import { MAX_DISCOUNT_PERCENT, quote, type Quote } from "../pricing";
import { capacity, MIN_GUESTS, type Package } from "../venue";
import { plannedLedger, type Ledger } from "./ledger";

/** Questions the office asks before a quote goes out. Nothing here changes a record. */

/** The floor is a whole percent. Compared without division, so a quote exactly on the floor passes. */
export const isBelowFloor = ({ profit, totalIncome }: Pick<Ledger, "profit" | "totalIncome">, floorPercent: number) =>
  totalIncome <= 0 || profit * 100 < floorPercent * totalIncome;

const ledgerFor = (p: Package, discountPercent: number) => plannedLedger(p, quote(p, discountPercent));

export type BreakEven = {
  /** From this many guests up to a full room the event pays for itself. Null when a full room loses money. */
  guests: number | null;
  /** Every stretch without a loss. The minimum spend can make a small event pay and a middle one not. */
  ranges: { from: number; to: number }[];
  capacity: number;
};

/** Tries every guest count: staff comes in whole people and the minimum spend bends the line, so no formula fits. */
export function breakEven(p: Package, discountPercent = 0): BreakEven {
  const most = capacity[p.space][p.layout];
  const ranges: BreakEven["ranges"] = [];
  for (let guests = MIN_GUESTS; guests <= most; guests++) {
    if (ledgerFor({ ...p, guests }, discountPercent).profit < 0) continue;
    const last = ranges.at(-1);
    if (last?.to === guests - 1) last.to = guests;
    else ranges.push({ from: guests, to: guests });
  }
  const top = ranges.at(-1);
  return { guests: top?.to === most ? top.from : null, ranges, capacity: most };
}

/** The most the office can take off and stay on the floor. Null when the full price is already below it. */
export function largestDiscount(p: Package, floorPercent: number): number | null {
  for (let percent = MAX_DISCOUNT_PERCENT; percent >= 0; percent--) {
    if (!isBelowFloor(ledgerFor(p, percent), floorPercent)) return percent;
  }
  return null;
}

type Offer = { package: Package; quote: Quote };
export type WhatIf = {
  before: Ledger;
  after: Ledger;
  change: { income: number; costs: number; contribution: number; profit: number };
  breakEven: BreakEven;
  marginFloorPercent: number;
  largestDiscount: number | null;
};

export function whatIf(now: Offer, next: Offer, marginFloorPercent: number): WhatIf {
  const before = plannedLedger(now.package, now.quote);
  const after = plannedLedger(next.package, next.quote);
  return {
    before, after,
    change: {
      income: after.totalIncome - before.totalIncome, costs: after.totalCosts - before.totalCosts,
      contribution: after.contribution - before.contribution, profit: after.profit - before.profit,
    },
    breakEven: breakEven(next.package, next.quote.discountPercent),
    marginFloorPercent,
    largestDiscount: largestDiscount(next.package, marginFloorPercent),
  };
}
