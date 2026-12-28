import { marginOf, percent, usd } from "@/lib/money";
import type { TriedQuote } from "@/lib/server/office";

/** What the venue keeps at this price, and how far that is from the floor. */
export function QuoteOutcome({ money: { after, largestDiscount, marginFloorPercent } }: Pick<Required<TriedQuote>, "money">) {
  return (
    <>
      <dl>
        <div><dt>{after.profit < 0 ? "We would lose" : "We would earn"}</dt><dd>{usd(Math.abs(after.profit))}</dd></div>
        <div><dt>Kept from income</dt><dd>{percent(marginOf(after))}</dd></div>
      </dl>
      <p>{largestDiscount === null ? `The full price keeps less than ${marginFloorPercent}%.` : `Up to ${largestDiscount}% off still keeps ${marginFloorPercent}%.`}</p>
    </>
  );
}
