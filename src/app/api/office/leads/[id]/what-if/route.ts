import { quoteChange } from "@/lib/forms";
import { quote } from "@/lib/pricing";
import { approvalState } from "@/lib/server/approvals";
import { problem, readBody, requirePerson } from "@/lib/server/requests";
import { store } from "@/lib/server/store";
import { whatIf } from "@/lib/server/whatIf";
import { packageSchema } from "@/lib/venue";

/** Tries a guest count or a discount without saving it. People who do not see profit get the price and the approval word. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requirePerson();
  if ("error" in access) return access.error;
  const body = await readBody(request, quoteChange);
  if ("error" in body) return body.error;
  const { id } = await params;
  const { leads, settings } = await store.read();
  const lead = leads.find((item) => item.id === id);
  if (!lead) return problem("We could not find this lead.", 404);

  const chosen = packageSchema.safeParse({ ...lead.package, guests: body.data.guests ?? lead.package.guests });
  if (!chosen.success) return problem(chosen.error.issues[0].message, 400);
  const next = { package: chosen.data, quote: quote(chosen.data, body.data.discountPercent ?? lead.quote.discountPercent) };
  const isSameQuote = next.quote.total === lead.quote.total && next.package.guests === lead.package.guests;
  const answer = { quote: next.quote, approval: approvalState({ ...next, approval: isSameQuote ? lead.approval : undefined }, settings) };

  return Response.json(access.person.seesProfit ? { ...answer, money: whatIf(lead, next, settings.marginFloorPercent) } : answer);
}
