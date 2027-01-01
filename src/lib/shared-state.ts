import { deserialize, serialize } from "node:v8";
import { gunzipSync, gzipSync } from "node:zlib";
import postgres from "postgres";

/*
 * Where the public demo keeps its data. A host like Vercel runs several copies of the server, and memory is not shared
 * between them. With DATABASE_URL set, the whole state of the demo is one row in Postgres. Without it, it stays in memory.
 *
 * This suits a small demo that starts over every day. A real customer gets the tables in supabase/migrations.
 */

export const APP = "wexley";

export type Query = (text: string, values?: unknown[]) => Promise<Record<string, unknown>[]>;
export type Db = { query: Query; transaction<T>(work: (query: Query) => Promise<T>): Promise<T> };

export type SharedState<T> = {
  /** A copy to look at. Changes to it are lost. */
  read(): Promise<T>;
  /** Opens the state, lets `work` change it and saves it. One change at a time; an error saves nothing. */
  change<R>(work: (state: T) => R | Promise<R>): Promise<R>;
};

/** Far above a normal day. It stops somebody from filling the database through the public forms. */
const MAX_BYTES = 2_000_000;
const RESET_HOUR_UTC = 8;

/** A new day or a new release starts from the example data again. */
export const demoDay = () => new Date(Date.now() - RESET_HOUR_UTC * 3_600_000).toISOString().slice(0, 10);
const currentEdition = () => `${process.env.VERCEL_GIT_COMMIT_SHA ?? "local"} ${demoDay()}`;

// Node's own format keeps dates, maps and missing values, which JSON would lose.
const pack = (state: unknown) => gzipSync(serialize(state));
const unpack = (data: unknown) => deserialize(gunzipSync(data as Uint8Array));

export function postgresState<T>(db: Db, seed: () => T | Promise<T>, edition = currentEdition): SharedState<T> {
  let known: { version: unknown; data: unknown } | null = null;

  const state: SharedState<T> = {
    change: (work) =>
      db.transaction(async (query) => {
        await query("insert into demo_state (app) values ($1) on conflict do nothing", [APP]);
        const [row] = await query("select edition, data from demo_state where app = $1 for update", [APP]);
        const isCurrent = row.edition === edition();
        const current: T = isCurrent ? unpack(row.data) : await seed();
        const result = await work(current);
        const data = pack(current);
        if (data.length > MAX_BYTES) throw new Error("The demo is full until it starts over");
        await query("update demo_state set edition = $2, data = $3, version = version + 1 where app = $1", [APP, edition(), data]);
        return result;
      }),

    async read() {
      // The data travels only when somebody has changed it since the last read.
      const [row] = await db.query(
        "select version::text as version, case when version::text <> $2 then data end as data from demo_state where app = $1 and edition = $3",
        [APP, known?.version ?? "", edition()],
      );
      if (!row) {
        await state.change(() => {});
        return state.read();
      }
      if (row.data) known = { version: row.version, data: row.data };
      return unpack(known!.data);
    },
  };
  return state;
}

/** Makes a store written for memory work on the shared state. Methods that are not named in `reads` save what they change. */
export function sharedStore<T, Store extends object>(state: SharedState<T>, open: (data: T) => Store, reads: readonly (keyof Store)[]): Store {
  return new Proxy({} as Store, {
    get(_, name) {
      // JavaScript asks every awaited object for `then`.
      if (typeof name !== "string" || name === "then") return undefined;
      const method = name as keyof Store;
      return async (...values: unknown[]) => {
        const call = (data: T) => {
          const store = open(data);
          return (store[method] as (...values: unknown[]) => unknown).apply(store, values);
        };
        return reads.includes(method) ? call(await state.read()) : state.change(call);
      };
    },
  });
}

export function connect(url: string): Db {
  // Outside this computer the connection is always encrypted.
  const isLocal = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  // Supabase's pooler does not support prepared statements.
  const sql = postgres(url, { prepare: false, max: 5, ssl: isLocal ? false : "require" });
  const on = (client: postgres.Sql | postgres.TransactionSql): Query => (text, values = []) =>
    client.unsafe(text, values as postgres.ParameterOrJSON<never>[]) as unknown as Promise<Record<string, unknown>[]>;
  return { query: on(sql), transaction: (work) => sql.begin((tx) => work(on(tx))) as Promise<never> };
}

// Pages and API routes are bundled apart, so the connection lives on the global object.
const shared = globalThis as typeof globalThis & { demoDatabase?: Db };

/** Null when no database is set. Then everything stays in memory. */
export const database = (): Db | null => (process.env.DATABASE_URL ? (shared.demoDatabase ??= connect(process.env.DATABASE_URL)) : null);
