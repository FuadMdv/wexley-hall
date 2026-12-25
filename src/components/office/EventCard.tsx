"use client";

import { ReceiptText } from "lucide-react";
import { useState } from "react";
import { Drawer } from "../Drawer";
import { QuoteLedger } from "../QuoteLedger";
import { EventFacts } from "./EventFacts";
import { EventPanel } from "./EventPanel";
import { ProfitFigure } from "./IncomeBar";
import { planStory } from "./planStory";
import { useEvent } from "./useEvent";

/** The picked event in short. The full account opens over the page. A coordinator gets the customer's price instead. */
export function EventCard({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { event, error, setEvent } = useEvent(id);
  const [isOpen, setOpen] = useState(false);
  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!event) return <p className="quiet">Opening the event</p>;
  const { money } = event;
  const needsCosts = money && event.isPast && !money.costsAreFinal;
  return (
    <>
      <div className="panel">
        <header>
          <h2>{event.name}</h2>
          <EventFacts event={event} />
        </header>
        {money ? (
          <>
            <ProfitFigure money={money} />
            <p>{planStory(event)}</p>
            <button className={needsCosts ? "btn btn-primary" : "btn"} onClick={() => setOpen(true)}><ReceiptText /> {needsCosts ? "Enter final costs" : "Full account"}</button>
          </>
        ) : (
          <>
            <QuoteLedger quote={event.quote} />
            <p className="quiet">{event.contact.name}, <a href={`mailto:${event.contact.email}`}>{event.contact.email}</a></p>
          </>
        )}
      </div>
      {isOpen && (
        <Drawer title={event.name} onClose={() => setOpen(false)}>
          <EventPanel id={event.id} onChanged={(saved) => { setEvent(saved); onChanged(); }} />
        </Drawer>
      )}
    </>
  );
}
