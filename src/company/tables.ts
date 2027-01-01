import { now, TODAY, today } from "@/lib/clock";
import { isBlocking, type Hold } from "@/lib/holds";
import type { Quote } from "@/lib/pricing";
import { exampleStaff } from "@/lib/server/people";
import type { Approval, Booking, Lead, Records } from "@/lib/server/records";
import { seedRecords } from "@/lib/server/seed";
import type { Db } from "@/lib/shared-state";
import { roomsIn, type Package } from "@/lib/venue";
import { moveDates } from "./example";
import { uuidOf } from "./ids";
import { fillTables, insertRows, type CompanyTables, type Row } from "./table-state";

/** Every room that is taken on a day, by a booking or by a hold that has not run out. */
const roomDays = ({ bookings, holds }: Records): Row[] => {
  const days = (id: { hold_id: string | null; booking_id: string | null }, { space, date }: Package) => roomsIn(space).map((room) => ({ room, day: date, ...id }));
  return [
    ...bookings.filter((booking) => !booking.cancelled).flatMap((booking) => days({ hold_id: null, booking_id: uuidOf(booking.id) }, booking.package)),
    ...holds.filter((hold) => isBlocking(hold, now())).flatMap((hold) => days({ hold_id: uuidOf(hold.id), booking_id: null }, hold.package)),
  ];
};

const contactRow = ({ name, email, company }: Lead["contact"]) => ({ contact_name: name, contact_email: email, company: company ?? null });
const toContact = (row: Row) => ({ name: row.contact_name, email: row.contact_email, company: row.company ?? undefined }) as Lead["contact"];
const iso = (time: unknown) => new Date(String(time)).toISOString();

/** A tour is a day and a time from the list, "2:00 PM". The table keeps it as one moment. */
function toTour(time: unknown): Lead["tour"] {
  if (!time) return undefined;
  const [hour, minute] = String(time).slice(11, 16).split(":");
  return { date: String(time).slice(0, 10), time: `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? "AM" : "PM"}` };
}

/** How the venue's data lies in the tables of supabase/migrations. */
export const companyTables: CompanyTables<Records> = {
  timeZone: "America/Chicago",
  tables: [
    { name: "venue_settings", key: ["only_row"], rows: ({ settings }) => [{ only_row: true, margin_floor_percent: settings.marginFloorPercent }] },
    {
      // The app shows the newest lead first, and the table keeps the order in which they came.
      name: "leads", key: ["id"],
      rows: ({ leads }) => leads.toReversed().map((lead) => ({
        id: uuidOf(lead.id), name: lead.name, ...contactRow(lead.contact), type: lead.package.type, event_date: lead.package.date, guests: lead.package.guests,
        package: lead.package, quote: lead.quote, price_version: lead.quote.priceVersion, status: lead.status, source: lead.source, note: lead.note,
        tour_at: lead.tour ? `${lead.tour.date} ${lead.tour.time}` : null, received_at: lead.receivedAt,
      })),
    },
    {
      name: "quote_approvals", key: ["lead_id"],
      rows: ({ leads }) => leads.flatMap(({ id, approval }) => (approval ? [{
        lead_id: uuidOf(id), state: approval.state, asked_by: approval.askedBy, asked_at: approval.askedAt, decided_by: approval.decidedBy ?? null, decided_at: approval.decidedAt ?? null,
      }] : [])),
    },
    {
      name: "holds", key: ["id"],
      rows: ({ holds }) => holds.map((hold) => ({
        id: uuidOf(hold.id), token: uuidOf(hold.token), lead_id: uuidOf(hold.leadId), event_date: hold.package.date, rooms: roomsIn(hold.package.space), package: hold.package,
        quote: hold.quote, created_at: hold.createdAt, expires_at: hold.expiresAt, deposit: hold.deposit, payment_id: hold.paymentId ?? null, closed: hold.closed ?? null,
      })),
    },
    {
      name: "bookings", key: ["id"],
      rows: ({ bookings }) => bookings.map(({ id, shortName, name, contact, package: chosen, quote, depositPaid, startsAt, cancelled }) => ({
        id: uuidOf(id), short_name: shortName, name, ...contactRow(contact), event_date: chosen.date, rooms: roomsIn(chosen.space), package: chosen, quote,
        deposit_paid: depositPaid, starts_at: startsAt, cancelled_on: cancelled?.on ?? null, fee_kept: cancelled?.feeKept ?? 0,
      })),
    },
    {
      name: "event_actuals", key: ["booking_id"],
      rows: ({ bookings }) => bookings.flatMap(({ id, actuals, cancelled }): Row[] => {
        const bills = { drinks: 0, cleaning: 0, utilities: 0, wear: 0, extras_billed: 0 };
        // A cancelled event has only the bills that could not be undone.
        if (cancelled) return [{ booking_id: uuidOf(id), guests: 0, ended_at: null, shifts: [], ...bills, food: cancelled.food, hired: cancelled.hired }];
        if (!actuals) return [];
        const { guests, endedAt, shifts, food, drinks, venue, extrasBilled } = actuals;
        return [{
          booking_id: uuidOf(id), guests, ended_at: endedAt, shifts, drinks, cleaning: venue.cleaning, utilities: venue.utilities, wear: venue.wear, extras_billed: extrasBilled,
          food, hired: venue.hired,
        }];
      }),
    },
    { name: "room_days", key: ["room", "day"], rows: roomDays },
  ],

  open(rows) {
    const approvalOf = new Map(rows.quote_approvals.map((row) => [row.lead_id, {
      state: row.state, askedBy: row.asked_by, askedAt: iso(row.asked_at), ...(row.decided_by ? { decidedBy: row.decided_by, decidedAt: iso(row.decided_at) } : {}),
    } as Approval]));
    const leads = rows.leads.toReversed().map((row): Lead => ({
      id: String(row.id), name: String(row.name), contact: toContact(row), package: row.package as Package, quote: row.quote as Quote, status: row.status as Lead["status"],
      approval: approvalOf.get(row.id), source: row.source as Lead["source"], receivedAt: iso(row.received_at), note: String(row.note), tour: toTour(row.tour_at),
    }));
    const contactOf = new Map(leads.map(({ id, contact }) => [id, contact]));
    const actualsOf = new Map(rows.event_actuals.map((row) => [row.booking_id, row]));

    const toBooking = (row: Row) => {
      const bills = actualsOf.get(row.id);
      return {
        id: row.id, shortName: row.short_name, name: row.name, contact: toContact(row), package: row.package, quote: row.quote, depositPaid: row.deposit_paid,
        startsAt: String(row.starts_at).slice(0, 5),
        cancelled: row.cancelled_on ? { on: row.cancelled_on, feeKept: row.fee_kept, food: bills?.food ?? 0, hired: bills?.hired ?? 0 } : undefined,
        actuals: bills && !row.cancelled_on ? {
          guests: bills.guests, endedAt: String(bills.ended_at).slice(0, 5), shifts: bills.shifts, food: bills.food, drinks: bills.drinks,
          venue: { cleaning: bills.cleaning, utilities: bills.utilities, wear: bills.wear, hired: bills.hired }, extrasBilled: bills.extras_billed,
        } : undefined,
      } as Booking;
    };
    return {
      leads,
      bookings: rows.bookings.map(toBooking),
      holds: rows.holds.map((row) => ({
        id: row.id, token: row.token, leadId: row.lead_id, contact: contactOf.get(String(row.lead_id)), package: row.package, quote: row.quote, createdAt: iso(row.created_at),
        expiresAt: iso(row.expires_at), deposit: row.deposit, paymentId: row.payment_id ?? undefined, closed: row.closed ?? undefined,
      }) as Hold),
      settings: { marginFloorPercent: Number(rows.venue_settings[0].margin_floor_percent) },
    };
  },
};

/** Puts in the example as it stands in the demo, moved so that its Tuesday lies in this week. */
export async function addExample(db: Db) {
  // The migration has put in the margin floor, which is the one of the example.
  const tables = companyTables.tables.filter(({ name }) => name !== "venue_settings");
  await insertRows(db.query, "staff", exampleStaff.map((person) => ({ ...person, id: uuidOf(person.id) })));
  await fillTables(db, { ...companyTables, tables }, moveDates(seedRecords(), TODAY, today()));
}
