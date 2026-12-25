"use client";

import type { EventDetail } from "@/lib/server/office";
import { QuoteLedger } from "../QuoteLedger";
import { EventFacts } from "./EventFacts";
import { EventMoney } from "./EventMoney";
import { FinalCosts } from "./FinalCosts";
import { useEvent } from "./useEvent";

/** The full account of one event, for people who see profit. It opens in a drawer. */
export function EventPanel({ id, onChanged }: { id: string; onChanged: (event: EventDetail) => void }) {
  const { event, error, setEvent } = useEvent(id);
  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!event) return <p className="quiet">Opening the event</p>;
  const { money, account } = event;
  return (
    <div className="panel">
      <EventFacts event={event} />
      {money && <EventMoney money={money} />}
      {money && account && event.isPast && !money.costsAreFinal && (
        <FinalCosts id={id} start={account.actuals} onSaved={(saved) => { setEvent(saved); onChanged(saved); }} />
      )}
      <details>
        <summary>What the customer pays</summary>
        <QuoteLedger quote={event.quote} />
      </details>
      <p className="quiet">{event.contact.name}, <a href={`mailto:${event.contact.email}`}>{event.contact.email}</a></p>
    </div>
  );
}
