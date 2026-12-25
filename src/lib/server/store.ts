import { roomStates, spaceState } from "../availability";
import { holdEnd, holdState, type Hold } from "../holds";
import { database, postgresState, sharedStore } from "../shared-state";
import type { Actuals } from "./costs";
import { takenPackages, type Approval, type Booking, type Lead, type Records } from "./records";
import { seedRecords } from "./seed";

/**
 * The only way to the data. For a real venue the same methods work on the tables in supabase/migrations.
 * Each change checks and writes in one step with no `await` between, so two people cannot take one date.
 * In Postgres the same promise is kept by the `room_days` primary key (see supabase/migrations).
 */
export interface Store {
  read(): Promise<Readonly<Records>>;
  /** False when a room was taken in the meantime. */
  placeHold(hold: Hold, now: Date): Promise<boolean>;
  payDeposit(token: string, paymentId: string | undefined, now: Date): Promise<Hold | undefined>;
  releaseHold(id: string, now: Date): Promise<boolean>;
  markRefunded(id: string): Promise<void>;
  /** Turns a live hold into a booking. False when the hold is no longer live. */
  bookHold(id: string, booking: Booking, now: Date): Promise<boolean>;
  addLead(lead: Lead): Promise<void>;
  /** A new quote drops the approval of the old one. */
  updateLead(id: string, change: Partial<Pick<Lead, "status" | "package" | "quote">>): Promise<Lead | undefined>;
  /** False when the quote is no longer the one with this total: the answer was about another price. */
  saveApproval(leadId: string, total: number, approval: Approval): Promise<boolean>;
  saveActuals(bookingId: string, actuals: Actuals): Promise<void>;
  setMarginFloor(percent: number): Promise<void>;
}

export function memoryStore(records: Records = seedRecords()): Store {
  const { bookings, holds, leads } = records;
  const isFree = (hold: Hold, now: Date) =>
    spaceState(hold.package.space, roomStates(hold.package.date, takenPackages(bookings), holds.filter((h) => h.id !== hold.id), now)) === "free";
  const findHold = (id: string) => holds.find((hold) => hold.id === id);

  return {
    async read() {
      return structuredClone(records);
    },
    async placeHold(hold, now) {
      if (!isFree(hold, now)) return false;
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
      bookings.push(structuredClone(booking));
      return true;
    },
    async addLead(lead) {
      leads.unshift(structuredClone(lead));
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
    async setMarginFloor(percent) {
      records.settings.marginFloorPercent = percent;
    },
    async saveActuals(bookingId, actuals) {
      const booking = bookings.find((item) => item.id === bookingId);
      if (booking) booking.actuals = structuredClone(actuals);
    },
  };
}

function openStore(): Store {
  const db = database();
  return db ? sharedStore(postgresState(db, seedRecords), memoryStore, ["read"]) : memoryStore();
}

// The dev server reloads modules on every edit; the records should outlive that.
const shared = globalThis as { wexleyStore?: Store };
export const store: Store = (shared.wexleyStore ??= openStore());
