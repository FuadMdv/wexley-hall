import { eventDetail } from "@/lib/server/office";
import { currentPerson } from "@/lib/server/people";
import { problem } from "@/lib/server/requests";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const event = await eventDetail((await params).id, await currentPerson());
  return event ? Response.json(event) : problem("We could not find this event.", 404);
}
