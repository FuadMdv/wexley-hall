import { z } from "zod";
import { quoteChange } from "@/lib/forms";
import { quote } from "@/lib/pricing";
import { mayGoOut } from "@/lib/server/approvals";
import { problem, readBody, requirePerson } from "@/lib/server/requests";
import { store } from "@/lib/server/store";
import { packageSchema } from "@/lib/venue";

/** The steps a person takes by hand. "Holding" and "Booked" are set by the hold itself. */
const change = z.union([z.object({ status: z.enum(["Quoted", "Contract sent", "Lost"]) }), quoteChange]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requirePerson();
  if ("error" in access) return access.error;
  const body = await readBody(request, change);
  if ("error" in body) return body.error;
  const { id } = await params;
  const { leads, holds, settings } = await store.read();
  const lead = leads.find((item) => item.id === id);
  if (!lead) return problem("We could not find this lead.", 404);

  if ("status" in body.data) {
    if (body.data.status !== "Lost" && !mayGoOut(lead, settings)) return problem("This quote needs the owner's approval before it goes out.", 409);
    await store.updateLead(id, { status: body.data.status });
    return Response.json({ done: true });
  }
  // A hold keeps the price it was made with, so guests and discount are settled before the hold.
  if (holds.some((hold) => hold.leadId === id && !hold.closed)) return problem("This lead already has a hold, and its price is settled.", 409);
  const next = packageSchema.safeParse({ ...lead.package, guests: body.data.guests ?? lead.package.guests });
  if (!next.success) return problem(next.error.issues[0].message, 400);
  await store.updateLead(id, { package: next.data, quote: quote(next.data, body.data.discountPercent ?? lead.quote.discountPercent) });
  return Response.json({ done: true });
}
