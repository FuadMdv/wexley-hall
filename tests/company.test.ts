import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { endSession, saveAccount, signIn, staffOf } from "@/company/accounts";
import { tableState } from "@/company/table-state";
import { addExample, companyTables } from "@/company/tables";
import { NOW, TODAY } from "@/lib/clock";
import { holdEnd, type Hold } from "@/lib/holds";
import { priceList, quote } from "@/lib/pricing";
import { ledgerOf } from "@/lib/server/ledger";
import type { Booking, Lead } from "@/lib/server/records";
import { memoryStore, READS } from "@/lib/server/store";
import { sharedStore, type Db } from "@/lib/shared-state";
import { suggestPackage } from "@/lib/suggest";
import { openEmptyDatabase } from "./empty-database";

let db: Db;
const openStore = () => sharedStore(tableState(db, companyTables), memoryStore, READS);

beforeAll(async () => {
  db = await openEmptyDatabase();
  await addExample(db);
});

/** The same records without ids, which are uuids in the tables, and with every moment written in the same way. */
const plain = (value: unknown) => JSON.parse(JSON.stringify(value, (key, item) => {
  if (/^(id|leadId|token)$/.test(key)) return undefined;
  return typeof item === "string" && /^\d{4}-\d\d-\d\dT/.test(item) ? new Date(item).toISOString() : item;
}));

function newLead(date: string): Lead {
  const chosen = suggestPackage({ type: "wedding", date, guests: 120, space: "main-hall" });
  return {
    id: crypto.randomUUID(), name: "Ada Moss, wedding", contact: { name: "Ada Moss", email: "ada@mail.example" }, package: chosen, quote: quote(chosen), status: "Holding",
    source: "Phone", receivedAt: NOW.toISOString(), note: "",
  };
}
const holdFor = (lead: Lead): Hold => ({
  id: crypto.randomUUID(), token: crypto.randomUUID(), package: lead.package, quote: lead.quote, contact: lead.contact, leadId: lead.id, createdAt: NOW.toISOString(), expiresAt: holdEnd(NOW), deposit: "none",
});

describe("the venue's own tables", () => {
  it("hold the same records as the demo", async () => {
    const [tables, memory] = [await openStore().read(), await memoryStore().read()];
    expect(plain(tables)).toEqual(plain(memory));
    expect(tables.bookings.map(ledgerOf)).toEqual(memory.bookings.map(ledgerOf));
  });

  it("know the price list the app works with", async () => {
    expect(await db.query("select rules from price_rules where version = $1", [priceList.version])).toEqual([{ rules: priceList }]);
  });

  it("give a date to one of two people who ask at once, and add only that lead", async () => {
    const [one, two] = [1, 2].map((): Lead => ({ ...newLead("2026-11-21"), tour: { date: "2026-06-05", time: "11:30 AM" } }));
    const answers = await Promise.all([one, two].map((lead) => openStore().placeHold(holdFor(lead), NOW, lead)));
    expect(answers.toSorted()).toEqual([false, true]);
    expect(await db.query("select count(*)::int as leads, min(tour_at at time zone 'America/Chicago')::text as tour from leads where name = 'Ada Moss, wedding'")).toEqual([{ leads: 1, tour: "2026-06-05 11:30:00" }]);
    expect((await openStore().read()).leads[0]).toMatchObject({ name: "Ada Moss, wedding", tour: { date: "2026-06-05", time: "11:30 AM" } });
  });

  it("turn a hold into a booking that keeps the room", async () => {
    const { holds } = await openStore().read();
    const hold = holds.at(-1)!;
    const booking: Booking = { id: crypto.randomUUID(), shortName: "Moss", name: "Ada Moss", contact: hold.contact, package: hold.package, quote: hold.quote, startsAt: "17:00", depositPaid: 0 };
    expect(await openStore().bookHold(hold.id, booking, NOW)).toBe(true);
    expect(await db.query("select room::text as room, hold_id, booking_id from room_days where day = '2026-11-21'")).toEqual([{ room: "main-hall", hold_id: null, booking_id: booking.id }]);
    expect((await openStore().read()).leads[0].status).toBe("Booked");
    await expect(db.query("insert into room_days (room, day, booking_id) values ('main-hall', '2026-11-21', $1)", [booking.id])).rejects.toThrow(/duplicate key/);
  });

  it("let the next hold have the rooms of one that ran out", async () => {
    const day = "2027-01-16";
    const [first, second] = [newLead(day), newLead(day)];
    expect(await openStore().placeHold(holdFor(first), NOW, first)).toBe(true);
    await db.query("update holds set created_at = '2026-05-01', expires_at = '2026-05-04' where lead_id = $1", [first.id]);
    expect(await openStore().placeHold(holdFor(second), NOW, second)).toBe(true);
    expect(await db.query("select h.lead_id from room_days d join holds h on h.id = d.hold_id where day = $1", [day])).toEqual([{ lead_id: second.id }]);
  });

  it("free the room when the office cancels an event", async () => {
    const [{ booking_id: id }] = await db.query("select booking_id from room_days where day = '2026-11-21'");
    expect(await openStore().cancelBooking(String(id), { on: TODAY, feeKept: 50000, food: 1200, hired: 0 })).toBe(true);
    expect(await openStore().cancelBooking(String(id), { on: TODAY, feeKept: 0, food: 0, hired: 0 })).toBe(false);
    expect(await db.query("select 1 from room_days where day = '2026-11-21'")).toEqual([]);
    expect((await openStore().read()).bookings.find((booking) => booking.id === id)!.cancelled).toEqual({ on: TODAY, feeKept: 50000, food: 1200, hired: 0 });
  });

  it("save the numbers after an event, and drop an approval with its quote", async () => {
    const { bookings, leads } = await openStore().read();
    const booking = bookings.find((item) => item.actuals && item.package.date < TODAY)!;
    await openStore().saveActuals(booking.id, { ...booking.actuals!, guests: 77 });
    expect(await db.query("select guests from event_actuals where booking_id = $1", [booking.id])).toEqual([{ guests: 77 }]);
    const asked = leads.find((lead) => lead.approval?.state === "asked")!;
    await openStore().updateLead(asked.id, { quote: quote(asked.package, 5) });
    expect(await db.query("select 1 from quote_approvals where lead_id = $1", [asked.id])).toEqual([]);
  });
});

it("asks every route of the office who is there", () => {
  const routes = readdirSync("src/app/api/office", { recursive: true, encoding: "utf8" }).filter((path) => path.endsWith("route.ts") && !path.startsWith("person"));
  expect(routes.length).toBeGreaterThan(8);
  for (const path of routes) {
    const code = readFileSync(`src/app/api/office/${path}`, "utf8");
    const handlers = code.match(/^export async function (GET|POST|PUT|PATCH)\(.*\n.*/gm) ?? [];
    for (const handler of handlers) expect(handler, path).toMatch(/await require(Person|ProfitAccess|Owner)\(\)/);
  }
});

describe("sign-in", () => {
  const PASSWORD = "a long test password";
  const EMAIL = "somebody@company.example";
  let staffId: string;
  beforeAll(async () => {
    staffId = String((await db.query("select id from staff order by name limit 1"))[0].id);
    await saveAccount(db, staffId, "Somebody@Company.example", PASSWORD);
  });

  it("opens a session, keeps only its hash and ends it", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    expect((await staffOf(db, token))?.id).toBe(staffId);
    expect(await db.query("select 1 from sessions where token_hash = $1", [token])).toEqual([]);
    await endSession(db, token);
    expect(await staffOf(db, token)).toBeNull();
  });

  it("answers the same to a wrong password and an unknown email, and refuses a short password", async () => {
    for (const email of [EMAIL, "nobody@company.example"]) await expect(signIn(db, email, "wrong")).rejects.toThrow("The email or the password is wrong.");
    await expect(saveAccount(db, staffId, EMAIL, "short")).rejects.toThrow(/12 characters/);
  });

  it("locks the account after five wrong tries, and a new password opens it and ends old sessions", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    await Promise.allSettled(Array.from({ length: 8 }, () => signIn(db, EMAIL, "wrong")));
    await expect(signIn(db, EMAIL, PASSWORD)).rejects.toThrow(/Too many tries/);
    await saveAccount(db, staffId, EMAIL, PASSWORD);
    expect(await staffOf(db, token)).toBeNull();
    await signIn(db, EMAIL, PASSWORD);
  });
});
