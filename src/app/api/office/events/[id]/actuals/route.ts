import { actualsForm, LONGEST_HOURS } from "@/lib/forms";
import { eventDetail } from "@/lib/server/office";
import { problem, readBody, requireProfitAccess } from "@/lib/server/requests";
import { minutesBetween } from "@/lib/server/staffing";
import { store } from "@/lib/server/store";

const isPossible = (from: string, to: string) => {
  const minutes = minutesBetween(from, to);
  return minutes > 0 && minutes <= LONGEST_HOURS * 60;
};

/** The real guests, hours and bills, entered after the event. They take the place of the plan everywhere. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requireProfitAccess();
  if ("error" in access) return access.error;
  const { id } = await params;
  const event = await eventDetail(id, access.person);
  if (!event) return problem("We could not find this event.", 404);
  if (event.cancelledOn) return problem("This event was cancelled.", 409);
  if (!event.isPast) return problem("The real numbers can be entered after the event.", 409);
  const body = await readBody(request, actualsForm);
  if ("error" in body) return body.error;
  const spans = [{ from: event.startsAt, to: body.data.endedAt }, ...body.data.shifts];
  if (!spans.every(({ from, to }) => isPossible(from, to))) return problem(`Please check the times: nothing here lasts longer than ${LONGEST_HOURS} hours.`, 400);
  await store.saveActuals(id, body.data);
  return Response.json(await eventDetail(id, access.person));
}
