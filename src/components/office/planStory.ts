import { usd } from "@/lib/money";
import type { GapReason } from "@/lib/server/ledger";
import type { EventDetail } from "@/lib/server/office";

function reasonWords({ key, label, cents }: GapReason) {
  if (key !== "guests") return label.toLowerCase();
  return cents < 0 ? "more guests than agreed" : "fewer guests than agreed";
}

/** Why the profit is what it is, in one sentence. */
export function planStory({ isPast, account, cancelledOn }: EventDetail) {
  if (cancelledOn) return "The fee we kept, less the bills that stayed with us.";
  const comparison = account?.comparison;
  if (!comparison) return isPast ? "The final costs are not entered yet." : "This is the plan.";
  const { gap, reasons } = comparison;
  if (reasons.length === 0) return "It went to plan.";
  // The biggest reason that pulled the same way as the whole gap.
  const reason = reasons.find(({ cents }) => Math.sign(cents) === Math.sign(gap)) ?? reasons[0];
  return `${usd(Math.abs(gap))} ${gap < 0 ? "below" : "above"} the plan. Main reason: ${reasonWords(reason)}, ${usd(Math.abs(reason.cents))}.`;
}
