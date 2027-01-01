import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const DIRECTOR = "00000000-0000-4000-8000-000000000001";
const COORDINATOR = "00000000-0000-4000-8000-000000000002";
const OWNER = "00000000-0000-4000-8000-000000000003";
const db = new PGlite();
let lead = "";

const placeHold = async (day: string, rooms: string, ends = "now() + interval '72 hours'") =>
  (await db.query<{ id: string | null }>(`select place_hold('${lead}', '${day}', '{${rooms}}', '{}', 'paid', ${ends}) as id`)).rows[0].id;

/** Runs a query the way a signed-in person, or a visitor, would. */
async function as<T>(user: string, sql: string) {
  await db.exec(`set role visitor; set request.jwt.claim.sub = '${user}'`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role; reset request.jwt.claim.sub");
  }
}

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated");
  for (const file of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  await db.exec(`
    create role visitor;
    grant usage on schema public to visitor;
    grant select, insert, update, delete on all tables in schema public to visitor;
    insert into staff values ('${DIRECTOR}', 'Nora', 'director'), ('${COORDINATOR}', 'Eli', 'coordinator'), ('${OWNER}', 'Ruth', 'owner');
`);
  const added = await db.query<{ id: string }>(`insert into leads (name, contact_name, contact_email, type, event_date, guests, package, quote, price_version, source)
    values ('Test', 'Test', 'test@mail.example', 'wedding', '2026-06-13', 120, '{}', '{}', '2026-1', 'Website') returning id`);
  lead = added.rows[0].id;
  await db.exec(`insert into bookings (id, name, event_date, rooms, package, quote) values ('${DIRECTOR}', 'Test', '2026-06-06', '{main-hall}', '{}', '{}');
    insert into room_days (room, day, booking_id) values ('main-hall', '2026-06-06', '${DIRECTOR}');
    insert into event_actuals (booking_id, guests, ended_at, shifts, food, drinks, cleaning, utilities, wear, hired)
      values ('${DIRECTOR}', 120, '01:30', '[]', 100, 200, 300, 400, 500, 600);`);
});

describe("holds", () => {
  it("lets one of two holds win, also when the second wants the whole venue", async () => {
    expect(await placeHold("2026-06-13", "loft")).toBeTruthy();
    expect(await placeHold("2026-06-13", "main-hall,loft,courtyard")).toBeNull();
    const { rows } = await db.query("select * from room_days where day = '2026-06-13'");
    expect(rows).toHaveLength(1); // the loser leaves nothing behind
  });
  it("gives the room to the next person when a hold has run out", async () => {
    const first = await placeHold("2026-06-20", "loft");
    await db.exec(`update holds set created_at = now() - interval '4 days', expires_at = now() - interval '1 day' where id = '${first}'`);
    expect(await placeHold("2026-06-20", "loft")).toBeTruthy();
  });
  it("does not hold a booked room", async () => {
    expect(await placeHold("2026-06-06", "main-hall")).toBeNull();
  });
});

describe("row level security", () => {
  it("shows a visitor taken rooms but no names, holds or costs", async () => {
    expect(await as("", "select room, state from taken_rooms('2026-06-06', '2026-06-06')")).toEqual([{ room: "main-hall", state: "booked" }]);
    for (const table of ["leads", "holds", "bookings", "event_actuals", "quote_approvals", "venue_settings", "room_days"]) expect(await as("", `select * from ${table}`)).toEqual([]);
  });
  it("shows costs and the margin floor to the owner and the director only", async () => {
    for (const table of ["event_actuals", "venue_settings"]) {
      expect(await as(OWNER, `select * from ${table}`)).toHaveLength(1);
      expect(await as(DIRECTOR, `select * from ${table}`)).toHaveLength(1);
      expect(await as(COORDINATOR, `select * from ${table}`)).toEqual([]);
    }
    expect(await as(COORDINATOR, "select * from bookings")).toHaveLength(1);
  });
  it("lets the owner alone move the margin floor", async () => {
    const move = "update venue_settings set margin_floor_percent = 20 returning margin_floor_percent";
    expect(await as(COORDINATOR, move)).toEqual([]);
    expect(await as(DIRECTOR, move)).toEqual([]);
    expect(await as(OWNER, move)).toHaveLength(1);
  });
  it("lets the office ask and the owner alone approve, until the quote changes", async () => {
    const approve = `update quote_approvals set state = 'approved', decided_by = '${OWNER}', decided_at = now() where lead_id = '${lead}' returning state`;
    await expect(as(COORDINATOR, `insert into quote_approvals (lead_id, asked_by, state) values ('${lead}', '${COORDINATOR}', 'approved')`)).rejects.toThrow(/row-level security|check constraint/);
    await as(COORDINATOR, `insert into quote_approvals (lead_id, asked_by) values ('${lead}', '${COORDINATOR}')`);
    expect(await as(COORDINATOR, approve)).toEqual([]);
    expect(await as(DIRECTOR, approve)).toEqual([]);
    expect(await as(OWNER, approve)).toEqual([{ state: "approved" }]);
    await as(COORDINATOR, `update leads set status = 'Quoted' where id = '${lead}'`);
    expect(await as(OWNER, "select * from quote_approvals")).toHaveLength(1);
    await as(COORDINATOR, `update leads set quote = '{"discountPercent": 30}' where id = '${lead}'`);
    expect(await as(OWNER, "select * from quote_approvals")).toEqual([]);
  });
  it("does not let a visitor place a hold past the server", async () => {
    await expect(as("", `select place_hold('${lead}', '2026-07-04', '{loft}', '{}', 'paid', now() + interval '1 day')`)).rejects.toThrow(/permission denied/);
  });
});

it("frees the room when an event is cancelled", async () => {
  const id = "00000000-0000-4000-8000-000000000009";
  await db.exec(`insert into bookings (id, name, event_date, rooms, package, quote) values ('${id}', 'Test', '2026-08-01', '{loft}', '{}', '{}');
    insert into room_days (room, day, booking_id) values ('loft', '2026-08-01', '${id}');`);
  expect(await placeHold("2026-08-01", "loft")).toBeNull();
  await db.exec(`update bookings set cancelled_on = '2026-06-01', fee_kept = 100 where id = '${id}'`);
  expect(await placeHold("2026-08-01", "loft")).toBeTruthy();
});
