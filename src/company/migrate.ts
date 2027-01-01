import { readdirSync, readFileSync } from "node:fs";
import type { Db } from "@/lib/shared-state";

/** The parts of Supabase our migrations rely on, for a plain Postgres. On Supabase they are there already. */
const SUPABASE_PARTS = `
  do $$ begin
    if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not pg_has_role(current_user, 'authenticated', 'member') then execute format('grant authenticated to %I', current_user); end if;
    if to_regprocedure('auth.uid()') is null then
      create schema if not exists auth;
      create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      grant usage on schema auth to anon, authenticated;
    end if;
  end $$`;

/** Runs the migrations this database has not seen yet, each in one piece. Returns their names. */
export async function migrate(db: Db, run: (sql: string) => Promise<unknown>, folder = "supabase/migrations"): Promise<string[]> {
  await run(SUPABASE_PARTS);
  await run("create table if not exists applied_migrations (name text primary key, at timestamptz not null default now()); alter table applied_migrations enable row level security");
  const done = new Set((await db.query("select name from applied_migrations")).map(({ name }) => name));
  const waiting = readdirSync(folder).filter((name) => name.endsWith(".sql") && !done.has(name)).sort();
  for (const name of waiting) {
    // Postgres treats statements sent together as one transaction.
    await run(`${readFileSync(`${folder}/${name}`, "utf8")}\n;insert into applied_migrations (name) values ('${name}');`);
  }
  return waiting;
}
