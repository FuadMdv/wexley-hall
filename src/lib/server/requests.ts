import type { z } from "zod";
import { currentPerson, type Person } from "./people";

export const problem = (message: string, status: number) => Response.json({ error: message }, { status });

/** Checks the body against a schema. On a mistake the customer gets the first message in plain words. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<{ data: z.output<T> } | { error: Response }> {
  const body = await request.json().catch(() => null);
  const result = schema.safeParse(body);
  if (result.success) return { data: result.data };
  return { error: problem(result.error.issues[0]?.message ?? "Please check the form.", 400) };
}

/** For routes with costs or profit. Everyone else gets a refusal before any data is read. */
export async function requireProfitAccess(): Promise<{ person: Person } | { error: Response }> {
  const person = await currentPerson();
  return person.seesProfit ? { person } : { error: problem("Only the owner and the events director see costs and profit.", 403) };
}

export async function requireOwner(): Promise<{ person: Person } | { error: Response }> {
  const person = await currentPerson();
  return person.isOwner ? { person } : { error: problem("Only the owner can do this.", 403) };
}

export const siteAddress = (request: Request) => process.env.SITE_URL ?? new URL(request.url).origin;
