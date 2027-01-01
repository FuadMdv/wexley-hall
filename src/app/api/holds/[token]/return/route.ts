import { redirect } from "next/navigation";
import { now } from "@/lib/clock";
import { paidSession, stripeClient, stripeIsOn } from "@/lib/server/payments";
import { store } from "@/lib/server/store";

/**
 * Stripe sends the customer here after paying. The webhook reports the same payment, but may be a few seconds late,
 * so the session is checked with Stripe here as well. The address alone proves nothing.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sessionId = new URL(request.url).searchParams.get("session");
  if (sessionId && stripeIsOn()) {
    const paid = await stripeClient().checkout.sessions.retrieve(sessionId).then(paidSession, () => null);
    if (paid?.token === token) await store.payDeposit(token, paid.paymentId, now());
  }
  redirect(`/hold/${encodeURIComponent(token)}`);
}
