import type { Db, Query, SharedState } from "@/lib/shared-state";

/*
 * Lets the store work on real tables. Reading takes one statement, so a screen never mixes two moments. A change opens
 * the data, runs the same rules as the demo and writes only the rows that are different afterwards, all or nothing.
 *
 * Changes wait for each other, and every read loads the tables. That is right for an office of a few dozen people.
 */

export type Row = Record<string, unknown>;

export type Table<T> = {
  name: string;
  key: string[];
  /** Every row has the same columns. Dates and lists are written as in JSON. */
  rows(data: T): Row[];
};

export type CompanyTables<T> = {
  /** Times without a zone are read in this one. */
  timeZone: string;
  /** Parents before the tables that point to them. */
  tables: Table<T>[];
  /** Rows arrive in the order in which they were added. */
  open(rows: Record<string, Row[]>): T;
};

const quoted = (name: string) => `"${name}"`;
const list = (names: string[], prefix = "") => names.map((name) => prefix + quoted(name)).join(", ");

async function load<T>(query: Query, { tables, open }: CompanyTables<T>): Promise<T> {
  const parts = tables.map(({ name }) => `'${name}', (select coalesce(json_agg(to_jsonb(t) - 'seq' order by t.seq), '[]') from ${quoted(name)} t)`);
  const [{ data }] = await query(`select json_build_object(${parts.join(", ")}) as data`);
  return open(data as Record<string, Row[]>);
}

/** The rows travel as one JSON text. Postgres turns each value into the type of its column. */
const source = (table: string) => `jsonb_populate_recordset(null::${quoted(table)}, $1::text::jsonb)`;

export async function insertRows(query: Query, table: string, rows: Row[]) {
  if (!rows.length) return;
  const columns = list(Object.keys(rows[0]));
  await query(`insert into ${quoted(table)} (${columns}) overriding system value select ${columns} from ${source(table)}`, [JSON.stringify(rows)]);
}

const sameKey = (key: string[]) => key.map((name) => `old.${quoted(name)} = new.${quoted(name)}`).join(" and ");

async function updateRows(query: Query, table: string, key: string[], rows: Row[]) {
  if (!rows.length) return;
  const changes = Object.keys(rows[0]).filter((name) => !key.includes(name)).map((name) => `${quoted(name)} = new.${quoted(name)}`);
  await query(`update ${quoted(table)} old set ${changes.join(", ")} from ${source(table)} new where ${sameKey(key)}`, [JSON.stringify(rows)]);
}

async function deleteRows(query: Query, table: string, key: string[], rows: Row[]) {
  if (rows.length) await query(`delete from ${quoted(table)} old using ${source(table)} new where ${sameKey(key)}`, [JSON.stringify(rows)]);
}

type Snapshot = Map<string, { row: Row; text: string }>[];

function snapshot<T>(tables: Table<T>[], data: T): Snapshot {
  return tables.map(({ key, rows }) => new Map(rows(data).map((row) => [JSON.stringify(key.map((name) => row[name])), { row, text: JSON.stringify(row) }])));
}

async function save<T>(query: Query, tables: Table<T>[], before: Snapshot, after: Snapshot) {
  // Children go before their parents, parents come before their children.
  for (const [i, { name, key }] of [...tables.entries()].reverse()) {
    await deleteRows(query, name, key, [...before[i]].filter(([id]) => !after[i].has(id)).map(([, { row }]) => row));
  }
  for (const [i, { name, key }] of tables.entries()) {
    const rows = [...after[i]];
    await insertRows(query, name, rows.filter(([id]) => !before[i].has(id)).map(([, { row }]) => row));
    await updateRows(query, name, key, rows.filter(([id, { text }]) => before[i].has(id) && before[i].get(id)!.text !== text).map(([, { row }]) => row));
  }
}

const useZone = (query: Query, timeZone: string) => query("select set_config('timezone', $1, true)", [timeZone]);

export function tableState<T>(db: Db, company: CompanyTables<T>): SharedState<T> {
  return {
    read: () =>
      db.transaction(async (query) => {
        await useZone(query, company.timeZone);
        return load(query, company);
      }),
    change: (work) =>
      db.transaction(async (query) => {
        await useZone(query, company.timeZone);
        await query("select pg_advisory_xact_lock(hashtext('company tables'))");
        const data = await load(query, company);
        const before = snapshot(company.tables, data);
        const result = await work(data);
        await save(query, company.tables, before, snapshot(company.tables, data));
        return result;
      }),
  };
}

/** Puts a whole example into empty tables. */
export const fillTables = <T>(db: Db, company: CompanyTables<T>, data: T) =>
  db.transaction(async (query) => {
    await useZone(query, company.timeZone);
    for (const { name, rows } of company.tables) await insertRows(query, name, rows(data));
  });
