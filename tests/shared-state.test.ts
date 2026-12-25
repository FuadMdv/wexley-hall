import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { postgresState, sharedStore, type Db, type Query } from "@/lib/shared-state";

let db: Db;
beforeAll(async () => {
  const pg = new PGlite();
  const on = (client: Pick<PGlite, "query">): Query => async (text, values) => (await client.query<Record<string, unknown>>(text, values)).rows;
  db = { query: on(pg), transaction: (work) => pg.transaction((tx) => work(on(tx as unknown as PGlite))) as Promise<never> };
  await pg.exec(readFileSync("supabase/migrations/0003_public_demo.sql", "utf8"));
});
beforeEach(async () => {
  await db.query("delete from demo_state");
});

const seed = () => ({ notes: ["first"], seen: new Map([["a", new Date(0)]]) });
const server = (edition = "monday") => postgresState(db, seed, () => edition);

it("shows one server what another one saved", async () => {
  const [one, two] = [server(), server()];
  expect(await two.read()).toEqual(seed());
  await one.change((state) => void state.notes.push("second"));
  expect((await two.read()).notes).toEqual(["first", "second"]);
});

it("loses nothing when two servers save at once", async () => {
  await Promise.all([server(), server(), server()].map((each, i) => each.change((state) => void state.notes.push(`note ${i}`))));
  expect((await server().read()).notes).toHaveLength(4);
});

it("saves nothing when the work fails, and ignores changes to a copy", async () => {
  await expect(server().change((state) => { state.notes.push("half"); throw new Error("stop"); })).rejects.toThrow("stop");
  (await server().read()).notes.push("only here");
  expect(await server().read()).toEqual(seed());
});

it("starts over with a new day or release", async () => {
  await server("monday").change((state) => void state.notes.push("second"));
  expect(await server("tuesday").read()).toEqual(seed());
});

it("carries a memory store over to the shared state", async () => {
  const open = (data: ReturnType<typeof seed>) => ({
    list: async () => data.notes,
    add: async (note: string) => data.notes.push(note),
  });
  const [one, two] = [server(), server()].map((state) => sharedStore(state, open, ["list"]));
  expect(await one.add("second")).toBe(2);
  expect(await two.list()).toEqual(["first", "second"]);
});