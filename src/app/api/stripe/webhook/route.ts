import type Stripe from "stripe";
import { now } from "@/lib/clock";
import { paidSession, stripeClient } from "@/lib/server/payments";
import { problem } from "@/lib/server/requests";
import { store } from "@/lib/server/store";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return problem("The webhook is not set up.", 503);

  let event: Stripe.Event;
  try {
    event = stripeClient().webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return problem("The signature is not valid.", 400);
  }
  if (event.type === "checkout.session.completed") {
    const paid = paidSession(event.data.object);
    if (paid) await store.payDeposit(paid.token, paid.paymentId, now());
  }
  return Response.json({ received: true });
}
