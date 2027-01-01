import { eventDetail } from "@/lib/server/office";
import { problem, requirePerson } from "@/lib/server/requests";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requirePerson();
  if ("error" in access) return access.error;
  const event = await eventDetail((await params).id, access.person);
  return event ? Response.json(event) : problem("We could not find this event.", 404);
}
