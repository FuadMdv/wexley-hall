"use client";

import { useState } from "react";
import { shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { LeadDetail } from "@/lib/server/office";
import { Beside } from "./Beside";
import { LeadRoom } from "./LeadRoom";
import { OfficeHead } from "./OfficeHead";

/** The list of leads, and the quote of the chosen one. */
export function LeadBoard({ leads, sender, isOwner }: { leads: LeadDetail[]; sender: string; isOwner: boolean }) {
  const [id, setId] = useState(leads[0]?.lead.id);
  const [isPicked, setPicked] = useState(false);
  const chosen = leads.find(({ lead }) => lead.id === id) ?? leads.at(0);
  if (!chosen) return <OfficeHead title="No leads yet" note="A request from the website or a date held by phone shows up here." />;
  const waiting = leads.filter(({ lead }) => lead.needsReply).length;
  const { quote, approval } = chosen.drafted;

  return (
    <>
      <OfficeHead title={waitingWords(waiting)} />
      <div className="leads">
        <ul className="card lead-list">
          {leads.map(({ lead, drafted }) => (
            <li key={lead.id}>
              <button className="row" aria-pressed={lead.id === chosen.lead.id} onClick={() => { setId(lead.id); setPicked(true); }}>
                <span>{lead.name}<small><em data-waiting={lead.needsReply || undefined}>{lead.status}</em>, {shortDay(lead.package.date)}</small></span>
                <strong>{usd(drafted.quote.total)}</strong>
              </button>
            </li>
          ))}
        </ul>
        <Beside title={chosen.lead.name} drawerBelow={1100} isPicked={isPicked} isBare onClose={() => setPicked(false)}>
          <LeadRoom key={`${chosen.lead.id}-${quote.total}-${chosen.lead.package.guests}-${approval}`} detail={chosen} sender={sender} isOwner={isOwner} />
        </Beside>
      </div>
    </>
  );
}

function waitingWords(waiting: number) {
  if (waiting === 0) return "Every lead has an answer";
  return waiting === 1 ? "1 lead is waiting for an answer" : `${waiting} leads are waiting for an answer`;
}
