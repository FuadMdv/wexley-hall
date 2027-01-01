import { companyDatabase } from "@/company/database";
import { tableState } from "@/company/table-state";
import { companyTables } from "@/company/tables";
import { roomStates, spaceState } from "../availability";
import { holdEnd, holdState, type Hold } from "../holds";
import { database, postgresState, sharedStore } from "../shared-state";
import type { Actuals } from "./costs";
import { takenPackages, type Approval, type Booking, type Lead, type Records } from "./records";
import { seedRecords } from "./seed";

/**
 * The only way to the data. For a real venue the same methods work on the tables in supabase/migrations (src/company).
 * Each change checks and writes in one step with no `await` between, so two people cannot take one date.
 * In Postgres the same promise is kept by the `room_days` primary key (see supabase/migrations).
 */
export interface Store {
  read(): Promise<Readonly<Records>>;
  /** Holds the rooms for a lead, and adds the lead when it is new. False when a room was taken in the meantime. */
  placeHold(hold: Hold, now: Date, newLead?: Lead): Promise<boolean>;
  payDeposit(token: string, paymentId: string | undefined, now: Date): Promise<Hold | undefined>;
  releaseHold(id: string, now: Date): Promise<boolean>;
  markRefunded(id: string): Promise<void>;
  /** Turns a live hold into a booking, and marks its lead. False when the hold is no longer live. */
  bookHold(id: string, booking: Booking, now: Date): Promise<boolean>;
  /** False when somebody else has just taken the time of the tour. */
  addLead(lead: Lead): Promise<boolean>;
  /** A new quote drops the approval of the old one. */
  updateLead(id: string, change: Partial<Pick<Lead, "status" | "package" | "quote">>): Promise<Lead | undefined>;
  /** False when the quote is no longer the one with this total: the answer was about another price. */
  saveApproval(leadId: string, total: number, approval: Approval): Promise<boolean>;
  saveActuals(bookingId: string, actuals: Actuals): Promise<void>;
  /** False when the event was cancelled before. */
  cancelBooking(bookingId: string, cancelled: NonNullable<Booking["cancelled"]>): Promise<boolean>;
  setMarginFloor(percent: number): Promise<void>;
}

export function memoryStore(records: Records = seedRecords()): Store {
  const { bookings, holds, leads } = records;
  const isFree = (hold: Hold, now: Date) =>
    spaceState(hold.package.space, roomStates(hold.package.date, takenPackages(bookings), holds.filter((h) => h.id !== hold.id), now)) === "free";
  const findHold = (id: string) => holds.find((hold) => hold.id === id);
  const setStatus = (leadId: string, status: Lead["status"]) => {
    const lead = leads.find((item) => item.id === leadId);
    if (lead) lead.status = status;
  };

  return {
    async read() {
      return structuredClone(records);
    },
    async placeHold(hold, now, newLead) {
      if (!isFree(hold, now)) return false;
      if (newLead) leads.unshift(structuredClone(newLead));
      setStatus(hold.leadId, "Holding");
      holds.push(structuredClone(hold));
      return true;
    },
    async payDeposit(token, paymentId, now) {
      const hold = holds.find((item) => item.token === token);
      // Stripe may report one payment twice; the second report changes nothing.
      if (!hold || hold.deposit !== "waiting") return structuredClone(hold);
      hold.deposit = "paid";
      hold.paymentId = paymentId;
      // The 72 hours start when the deposit arrives. A payment that came too late still counts if the date is free;
      // if not, the hold stays expired and the office sees a refund to make.
      if (!hold.closed && (holdState(hold, now) === "held" || isFree(hold, now))) hold.expiresAt = holdEnd(now);
      return structuredClone(hold);
    },
    async releaseHold(id, now) {
      const hold = findHold(id);
      if (!hold || !["held", "paying"].includes(holdState(hold, now))) return false;
      hold.closed = "released";
      return true;
    },
    async markRefunded(id) {
      const hold = findHold(id);
      if (hold?.deposit === "paid") hold.deposit = "refunded";
    },
    async bookHold(id, booking, now) {
      const hold = findHold(id);
      if (!hold || holdState(hold, now) !== "held") return false;
      hold.closed = "booked";
      setStatus(hold.leadId, "Booked");
      bookings.push(structuredClone(booking));
      return true;
    },
    async addLead(lead) {
      const { tour } = lead;
      if (tour && leads.some((other) => other.tour?.date === tour.date && other.tour.time === tour.time)) return false;
      leads.unshift(structuredClone(lead));
      return true;
    },
    async updateLead(id, change) {
      const lead = leads.find((item) => item.id === id);
      if (!lead) return undefined;
      Object.assign(lead, structuredClone(change));
      if (change.quote) lead.approval = undefined;
      return structuredClone(lead);
    },
    async saveApproval(leadId, total, approval) {
      const lead = leads.find((item) => item.id === leadId);
      if (lead?.quote.total !== total) return false;
      lead.approval = { ...approval };
      return true;
    },
    async cancelBooking(bookingId, cancelled) {
      const booking = bookings.find((item) => item.id === bookingId);
      if (!booking || booking.cancelled) return false;
      booking.cancelled = { ...cancelled };
      return true;
    },
    async setMarginFloor(percent) {
      records.settings.marginFloorPercent = percent;
    },
    async saveActuals(bookingId, actuals) {
      const booking = bookings.find((item) => item.id === bookingId);
      if (booking) booking.actuals = structuredClone(actuals);
    },
  };
}

export const READS: (keyof Store)[] = ["read"];

function openStore(): Store {
  const venue = companyDatabase();
  if (venue) return sharedStore(tableState(venue, companyTables), memoryStore, READS);
  const db = database();
  return db ? sharedStore(postgresState(db, seedRecords), memoryStore, READS) : memoryStore();
}

// The dev server reloads modules on every edit; the records should outlive that.
const shared = globalThis as { wexleyStore?: Store };
export const store: Store = (shared.wexleyStore ??= openStore());
