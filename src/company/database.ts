import { connect, type Db } from "@/lib/shared-state";

const shared = globalThis as typeof globalThis & { companyDatabase?: Db };

/** The company's own tables from supabase/migrations. Null in the public demo, which needs no tables of its own. */
export const companyDatabase = (): Db | null =>
  process.env.COMPANY_DATABASE_URL ? (shared.companyDatabase ??= connect(process.env.COMPANY_DATABASE_URL)) : null;
