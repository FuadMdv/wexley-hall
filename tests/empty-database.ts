import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { connect, type Db, type Query } from "@/lib/shared-state";
import { migrate } from "@/company/migrate";

/** PGlite, or an empty Postgres server when TEST_DATABASE_URL names one. GitHub runs both. */
export async function openEmptyDatabase(): Promise<Db> {
  if (process.env.TEST_DATABASE_URL) {
    const db = connect(process.env.TEST_DATABASE_URL);
    await migrate(db, (sql) => db.query(sql));
    return db;
  }
  const pg = new PGlite({ extensions: { btree_gist } });
  const on = (client: Pick<PGlite, "query">): Query => async (text, values) => (await client.query<Record<string, unknown>>(text, values)).rows;
  const db: Db = { query: on(pg), transaction: (work) => pg.transaction((tx) => work(on(tx as unknown as PGlite))) as Promise<never> };
  await migrate(db, (sql) => pg.exec(sql));
  return db;
}
