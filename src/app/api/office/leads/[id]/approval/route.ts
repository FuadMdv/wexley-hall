import { approvalAction } from "@/lib/forms";
import { approvalState, askOwner, decide } from "@/lib/server/approvals";
import { problem, readBody, requireOwner, requirePerson } from "@/lib/server/requests";
import { store } from "@/lib/server/store";

/** Anyone in the office can ask. Only the owner can answer. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requirePerson();
  if ("error" in access) return access.error;
  const body = await readBody(request, approvalAction);
  if ("error" in body) return body.error;
  const { id } = await params;
  const find = async () => {
    const { leads, settings } = await store.read();
    const lead = leads.find((item) => item.id === id);
    return lead && { lead, state: approvalState(lead, settings) };
  };

  if (body.data.action === "ask") {
    const found = await find();
    if (!found) return problem("We could not find this lead.", 404);
    if (found.state === "refused") return problem("The owner said no to this quote. Change it before you ask again.", 409);
    if (found.state !== "needed") return problem("There is nothing to ask for this quote.", 409);
    if (!(await askOwner(found.lead, access.person))) return quoteChanged();
    return Response.json({ approval: "asked" });
  }

  const owner = await requireOwner();
  if ("error" in owner) return owner.error;
  const found = await find();
  if (!found) return problem("We could not find this lead.", 404);
  if (found.state !== "asked" && found.state !== "needed") return problem("This quote does not wait for an answer.", 409);
  const answer = body.data.action === "approve" ? "approved" : "refused";
  if (!(await decide(found.lead, body.data.total, owner.person, answer))) return quoteChanged();
  return Response.json({ approval: answer });
}

const quoteChanged = () => problem("The quote has changed. Please look at it again.", 409);
