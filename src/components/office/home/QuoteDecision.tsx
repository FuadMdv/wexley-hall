"use client";

import { CalendarDays, Check, MapPin, Send, Users, UtensilsCrossed, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { longDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import { eventTypeNames, layoutNames, menuNames, spaceNames } from "@/lib/venue";
import type { OpenQuote } from "@/lib/server/home";
import { answerQuote, askOwner, changeQuote, setLeadStatus } from "../leadRequests";
import { DiscountSlider } from "../DiscountSlider";
import { useAction } from "../useAction";
import { useQuoteTrial } from "../useQuoteTrial";

/** The quote is drafted from the price list. A person tries a discount, sees what is left, and decides. */
export function QuoteDecision({ open, isOwner, onDone }: { open: OpenQuote; isOwner: boolean; onDone: (message: string) => void }) {
  const { lead, dateIsFree, drafted } = open;
  const router = useRouter();
  const { isBusy, error, run } = useAction();
  const { change: { discountPercent: discount }, tried, isSettled, problem, tryChange } = useQuoteTrial(lead, drafted);
  const { quote, approval, money } = tried;
  const mayGoOut = approval === "not-needed" || approval === "approved";

  const saveDiscount = async () => {
    if (discount !== drafted.quote.discountPercent) await changeQuote(lead.id, { discountPercent: discount });
  };
  const markQuoted = async () => {
    await setLeadStatus(lead.id, "Quoted");
    onDone(`${lead.name} is quoted at ${usd(quote.total)}.`);
    router.refresh();
  };
  const useQuote = () => run(async () => {
    await saveDiscount();
    await markQuoted();
  });
  const ask = () => run(async () => {
    await saveDiscount();
    await askOwner(lead.id);
    onDone("");
    router.refresh();
  });
  const answer = (action: "approve" | "refuse") => run(async () => {
    await saveDiscount();
    await answerQuote(lead.id, action, quote.total);
    if (action === "approve") return markQuoted();
    onDone(`You said no to ${lead.name} at ${usd(quote.total)}.`);
    router.refresh();
  });
  const isWaiting = isBusy || !isSettled;

  return (
    <div className="quote-decision">
      <div className="quote-lead">
        <h3>{lead.name}</h3>
        <p>{approval === "asked" && isOwner ? "Waits for your word" : `New lead, ${eventTypeNames[lead.package.type].toLowerCase()}`}</p>
      </div>
      <ul className="quote-facts">
        <li><CalendarDays />{longDay(lead.package.date)}{!dateIsFree && <b className="bad">Taken</b>}</li>
        <li><Users />{lead.package.guests} guests</li>
        <li><MapPin />{spaceNames[lead.package.space]}, {layoutNames[lead.package.layout].toLowerCase()}</li>
        <li><UtensilsCrossed />{menuNames[lead.package.menu]}</li>
      </ul>

      <div className="quote-trial">
        <p className="quote-total">Quote<strong>{usd(quote.total)}</strong></p>
        <DiscountSlider value={discount} isDisabled={isBusy} onChange={(discountPercent) => tryChange({ discountPercent })} />
        <p className="quote-keep" data-low={approval !== "not-needed" || undefined}>{money.after.profit < 0 ? "You would lose" : "You would earn"}<strong>{usd(money.after.profit)}</strong><span>{Math.round((money.after.profit / quote.total) * 100)}% of the quote</span></p>
      </div>

      {(error || problem) && <p className="form-error" role="alert">{error || problem}</p>}
      <div className="quote-actions">
        {mayGoOut && <button className="btn btn-primary" disabled={isWaiting} onClick={useQuote}><Check /> Use this quote</button>}
        {!mayGoOut && isOwner && <button className="btn btn-primary" disabled={isWaiting || approval === "refused"} onClick={() => answer("approve")}><Check /> Approve at {discount}% off</button>}
        {approval === "asked" && isOwner && <button className="btn" disabled={isWaiting} onClick={() => answer("refuse")}><X /> Say no</button>}
        {!mayGoOut && !isOwner && (
          <button className="btn btn-primary" disabled={isWaiting || approval !== "needed"} onClick={ask}>
            <Send /> {{ needed: "Ask the owner to approve", asked: "The owner has not answered yet", refused: "The owner said no" }[approval]}
          </button>
        )}
      </div>
    </div>
  );
}
