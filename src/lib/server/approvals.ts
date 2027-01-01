import { now } from "../clock";
import type { Quote } from "../pricing";
import type { Package } from "../venue";
import { plannedLedger } from "./ledger";
import type { Person } from "./people";
import type { Approval, Lead, Settings } from "./records";
import { store } from "./store";
import { isBelowFloor } from "./whatIf";

/**
 * A quote below the margin floor waits for the owner. The office sees only this word, never the margin behind it.
 * "needed": nobody has asked yet.
 */
export type ApprovalState = "not-needed" | "needed" | Approval["state"];

const isBelow = (offer: { package: Package; quote: Quote }, { marginFloorPercent }: Settings) =>
  isBelowFloor(plannedLedger(offer.package, offer.quote), marginFloorPercent);

export function approvalState(lead: Pick<Lead, "package" | "quote" | "approval">, settings: Settings): ApprovalState {
  return isBelow(lead, settings) ? (lead.approval?.state ?? "needed") : "not-needed";
}

/** The one question asked before a quote, a contract or a booking. */
export const mayGoOut = (lead: Lead, settings: Settings) => ["not-needed", "approved"].includes(approvalState(lead, settings));

export function askOwner(lead: Lead, person: Person) {
  return store.saveApproval(lead.id, lead.quote.total, { state: "asked", askedBy: person.name, askedAt: now().toISOString() });
}

/** `total` is the price the owner looked at. False when the quote has another price by now. */
export function decide(lead: Lead, total: number, person: Person, state: "approved" | "refused") {
  const asked = lead.approval ?? { askedBy: person.name, askedAt: now().toISOString() };
  return store.saveApproval(lead.id, total, { ...asked, state, decidedBy: person.name, decidedAt: now().toISOString() });
}
