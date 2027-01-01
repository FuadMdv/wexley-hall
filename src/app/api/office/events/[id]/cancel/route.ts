import { today } from "@/lib/clock";
import { cancelForm } from "@/lib/forms";
import { eventDetail } from "@/lib/server/office";
import { problem, readBody, requireProfitAccess } from "@/lib/server/requests";
import { store } from "@/lib/server/store";

/** Calls an event off and frees its rooms. The fee and the bills that stay take the place of the plan. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requireProfitAccess();
  if ("error" in access) return access.error;
  const { id } = await params;
  const event = await eventDetail(id, access.person);
  if (!event) return problem("We could not find this event.", 404);
  if (event.isPast) return problem("This event has already taken place.", 409);
  const body = await readBody(request, cancelForm);
  if ("error" in body) return body.error;
  if (body.data.feeKept > event.quote.total) return problem("The fee cannot be higher than the price of the event.", 400);
  if (!(await store.cancelBooking(id, { on: today(), ...body.data }))) return problem("This event was already cancelled.", 409);
  return Response.json(await eventDetail(id, access.person));
}
