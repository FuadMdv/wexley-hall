import type { Quote } from "./pricing";
import type { Package } from "./venue";

export const HOLD_HOURS = 72;
/** A date waits this long for the deposit. Stripe does not allow a shorter checkout. */
export const PAYMENT_MINUTES = 30;

export type Contact = { name: string; email: string; company?: string };

export type Hold = {
  id: string;
  /** Goes in the customer's link. The id does not open anything. */
  token: string;
  package: Package;
  quote: Quote;
  contact: Contact;
  leadId: string;
  createdAt: string;
  expiresAt: string;
  /** "none" is a hold the office made by hand, without a deposit. */
  deposit: "none" | "waiting" | "paid" | "refunded";
  /** Set by Stripe, needed for the refund. */
  paymentId?: string;
  closed?: "released" | "booked";
};

export type HoldState = "paying" | "held" | "expired" | "released" | "booked";

export function holdState(hold: Hold, now: Date): HoldState {
  if (hold.closed) return hold.closed;
  if (new Date(hold.expiresAt) <= now) return "expired";
  return hold.deposit === "waiting" ? "paying" : "held";
}

/** Someone paying right now keeps the date too, or two people could pay for the same day. */
export const isBlocking = (hold: Hold, now: Date) => ["paying", "held"].includes(holdState(hold, now));

export const refundIsDue = (hold: Hold, now: Date) =>
  hold.deposit === "paid" && ["expired", "released"].includes(holdState(hold, now));

export const holdEnd = (from: Date) => new Date(from.getTime() + HOLD_HOURS * 3_600_000).toISOString();
export const paymentEnd = (from: Date) => new Date(from.getTime() + PAYMENT_MINUTES * 60_000).toISOString();
export const hoursLeft = (hold: Pick<Hold, "expiresAt">, now: Date) =>
  Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - now.getTime()) / 3_600_000));
