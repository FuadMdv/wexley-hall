import type { ReactNode } from "react";
import { usd } from "@/lib/money";
import type { Quote } from "@/lib/pricing";
import { eventTypeNames, spaceNames, type Package } from "@/lib/venue";
import { QuoteLedger } from "../QuoteLedger";
import { SpacePlan } from "../SpacePlan";

/** The event the visitor has put together: its room, its price and, once there is one, the deposit. */
export function EventSummary({ package: chosen, quote, deposit, children }: { package: Package; quote: Quote; deposit?: string; children?: ReactNode }) {
  return (
    <aside className="summary" aria-label="Your event">
      <header>
        <h2>{eventTypeNames[chosen.type]} for {chosen.guests}<small>{spaceNames[chosen.space]}, {chosen.hours} hours</small></h2>
        <strong>{usd(quote.total)}<small>With service and tax</small></strong>
      </header>
      <SpacePlan package={chosen} />
      {deposit && <p className="summary-deposit">Deposit <b>{deposit}</b></p>}
      <details>
        <summary>The price line by line</summary>
        <QuoteLedger quote={quote} />
      </details>
      {children}
    </aside>
  );
}
