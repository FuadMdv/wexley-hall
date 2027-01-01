import { cookies } from "next/headers";
import { z } from "zod";
import { isDemo, people, PERSON_COOKIE } from "@/lib/server/people";
import { problem, readBody } from "@/lib/server/requests";

const choice = z.object({ id: z.enum(people.map((person) => person.id)) });

/** The switch between the people of the demo. */
export async function POST(request: Request) {
  if (!isDemo()) return problem("People sign in here.", 404);
  const body = await readBody(request, choice);
  if ("error" in body) return body.error;
  (await cookies()).set(PERSON_COOKIE, body.data.id, { httpOnly: true, sameSite: "lax", path: "/" });
  return Response.json({ id: body.data.id });
}
