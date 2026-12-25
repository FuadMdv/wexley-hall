import { NOW } from "@/lib/clock";
import { stripeIsOn } from "@/lib/server/payments";
import { problem } from "@/lib/server/requests";
import { store } from "@/lib/server/store";

/** The button on the test checkout page. With a Stripe key set, only Stripe can mark a deposit as paid. */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (stripeIsOn()) return problem("The test checkout is off.", 404);
  const hold = await store.payDeposit((await params).token, undefined, NOW);
  return hold ? Response.json({ paid: true }) : problem("We could not find this hold.", 404);
}
