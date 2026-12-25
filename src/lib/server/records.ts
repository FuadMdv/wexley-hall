import type { Contact, Hold } from "../holds";
import type { Quote } from "../pricing";
import type { Package } from "../venue";
import type { Actuals } from "./costs";

export type Booking = {
  id: string;
  /** One or two words, so the name fits a calendar cell. */
  shortName: string;
  name: string;
  contact: Contact;
  package: Package;
  /** The agreed price. A new price list does not change it. */
  quote: Quote;
  depositPaid: number;
  /** Clock time in Nashville. The event may end after midnight. */
  startsAt: string;
  /** Entered by the office after the event. Until then the plan is shown. */
  actuals?: Actuals;
  /** The fee we kept, and the food and hired items that could not be sent back. */
  cancelled?: { on: string; feeKept: number; food: number; hired: number };
};

export const LEAD_STATUSES = ["New", "Quoted", "Tour booked", "Holding", "Contract sent", "Booked", "Lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** The owner's word on a quote below the margin floor. It is for this quote only and goes when the quote changes. */
export type Approval = { state: "asked" | "approved" | "refused"; askedBy: string; askedAt: string; decidedBy?: string; decidedAt?: string };

export type Lead = {
  id: string;
  name: string;
  contact: Contact;
  package: Package;
  quote: Quote;
  status: LeadStatus;
  approval?: Approval;
  source: "Website" | "Phone";
  receivedAt: string;
  note: string;
  tour?: { date: string; time: string };
};

/** Set by the owner. Without approval, no quote below this margin leaves the office. */
export type Settings = { marginFloorPercent: number };

export type Records = { bookings: Booking[]; holds: Hold[]; leads: Lead[]; settings: Settings };

/** A cancelled event no longer takes its room. */
export const takenPackages = (bookings: readonly Booking[]) => bookings.filter((booking) => !booking.cancelled).map((booking) => booking.package);
