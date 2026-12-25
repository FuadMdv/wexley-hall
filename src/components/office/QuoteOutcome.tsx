import { marginOf, percent, usd } from "@/lib/money";
import type { TriedQuote } from "@/lib/server/office";

/** What the venue keeps at this price, and how far that is from the floor. */
export function QuoteOutcome({ money, approval }: Pick<Required<TriedQuote>, "money" | "approval">) {
  const { after, largestDiscount, marginFloorPercent } = money;
  return (
    <div className="outcome" data-low={approval !== "not-needed" || undefined}>
      <div><span>{after.profit < 0 ? "You would lose" : "You would earn"}</span><strong>{usd(after.profit)}</strong></div>
      <div><span>Kept from income</span><strong>{percent(marginOf(after))}</strong></div>
      <p>{largestDiscount === null ? `The full price keeps less than ${marginFloorPercent}%.` : `Up to ${largestDiscount}% off still keeps ${marginFloorPercent}%.`}</p>
    </div>
  );
}
