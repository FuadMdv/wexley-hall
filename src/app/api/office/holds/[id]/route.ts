import { now } from "@/lib/clock";
import { holdAction } from "@/lib/forms";
import { refundIsDue } from "@/lib/holds";
import { bookHold } from "@/lib/server/office";
import { sendRefund } from "@/lib/server/payments";
import { problem, readBody, requirePerson } from "@/lib/server/requests";
import { store } from "@/lib/server/store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requirePerson();
  if ("error" in access) return access.error;
  const { id } = await params;
  const body = await readBody(request, holdAction);
  if ("error" in body) return body.error;

  if (body.data.action === "book") {
    const result = await bookHold(id);
    if (result === "needs-approval") return problem("This price needs the owner's approval before it can be booked.", 409);
    return result === "booked" ? done() : problem("This hold has ended, so it cannot be booked.", 409);
  }
  if (body.data.action === "release") return (await store.releaseHold(id, now())) ? done() : problem("This hold has already ended.", 409);

  const hold = (await store.read()).holds.find((item) => item.id === id);
  if (!hold || !refundIsDue(hold, now())) return problem("There is no deposit to send back.", 409);
  try {
    await sendRefund(hold);
  } catch (error) {
    console.error("Refund failed", error);
    return problem("Stripe did not accept the refund. Please try again.", 502);
  }
  await store.markRefunded(id);
  return done();
}

const done = () => Response.json({ done: true });
