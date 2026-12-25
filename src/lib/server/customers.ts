import { randomUUID } from "node:crypto";
import { NOW } from "../clock";
import { holdEnd, paymentEnd, type Contact, type Hold } from "../holds";
import { quote } from "../pricing";
import { eventTypeNames, type Package } from "../venue";
import type { Lead } from "./records";
import { store } from "./store";

const newId = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;

type NewLead = Pick<Lead, "contact" | "package" | "source" | "status"> & Partial<Pick<Lead, "note" | "tour">>;

function makeLead(input: NewLead): Lead {
  const { contact, package: chosen } = input;
  return {
    note: "",
    ...input,
    id: newId("L"),
    name: `${contact.company || contact.name}, ${eventTypeNames[chosen.type].toLowerCase()}`,
    quote: quote(chosen),
    receivedAt: NOW.toISOString(),
  };
}

export async function addLead(input: NewLead) {
  await store.addLead(makeLead(input));
}

type NewHold = { package: Package; contact: Contact; withDeposit: boolean; /** Set when the office holds a date for a lead it already has. */ existing?: Lead };

/** Puts a hold on the date, or returns null when someone else was faster. The price is worked out here, not taken from the browser. */
export async function placeHold({ package: chosen, contact, withDeposit, existing }: NewHold): Promise<Hold | null> {
  // A lead we already have keeps its own quote, with any discount the office gave.
  const lead = existing ?? makeLead({ contact, package: chosen, status: "Holding", source: withDeposit ? "Website" : "Phone" });
  const hold: Hold = {
    id: newId("H"),
    token: randomUUID(),
    package: chosen,
    quote: lead.quote,
    contact,
    leadId: lead.id,
    createdAt: NOW.toISOString(),
    expiresAt: withDeposit ? paymentEnd(NOW) : holdEnd(NOW),
    deposit: withDeposit ? "waiting" : "none",
  };
  if (!(await store.placeHold(hold, NOW))) return null;
  if (existing) await store.updateLead(existing.id, { status: "Holding" });
  else await store.addLead(lead);
  return hold;
}
