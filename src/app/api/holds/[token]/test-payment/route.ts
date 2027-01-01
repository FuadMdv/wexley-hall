import { now } from "@/lib/clock";
import { stripeIsOn } from "@/lib/server/payments";
import { isDemo } from "@/lib/server/people";
import { problem } from "@/lib/server/requests";
import { store } from "@/lib/server/store";

/** The button on the demo's test checkout. With a Stripe key, and in a real venue, only Stripe can mark a deposit as paid. */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (stripeIsOn() || !isDemo()) return problem("The test checkout is off.", 404);
  const hold = await store.payDeposit((await params).token, undefined, now());
  return hold ? Response.json({ paid: true }) : problem("We could not find this hold.", 404);
}
