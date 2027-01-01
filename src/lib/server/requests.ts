import type { z } from "zod";
import { signedInPerson, type Person } from "./people";

export const TOO_OFTEN = "That was a lot of requests. Please try again in ten minutes, or write to us.";

export const problem = (message: string, status: number) => Response.json({ error: message }, { status });

/** Checks the body against a schema. On a mistake the customer gets the first message in plain words. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<{ data: z.output<T> } | { error: Response }> {
  const body = await request.json().catch(() => null);
  const result = schema.safeParse(body);
  if (result.success) return { data: result.data };
  return { error: problem(result.error.issues[0]?.message ?? "Please check the form.", 400) };
}

type Access = Promise<{ person: Person } | { error: Response }>;

/** For every route of the office. */
export async function requirePerson(): Access {
  const person = await signedInPerson();
  return person ? { person } : { error: problem("Please sign in.", 401) };
}

/** For routes with costs or profit. Everyone else gets a refusal before any data is read. */
export async function requireProfitAccess(): Access {
  const access = await requirePerson();
  return "error" in access || access.person.seesProfit ? access : { error: problem("Only the owner and the events director see costs and profit.", 403) };
}

export async function requireOwner(): Access {
  const access = await requirePerson();
  return "error" in access || access.person.isOwner ? access : { error: problem("Only the owner can do this.", 403) };
}

export const siteAddress = (request: Request) => process.env.SITE_URL ?? new URL(request.url).origin;
