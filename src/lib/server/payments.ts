import Stripe from "stripe";
import type { Hold } from "../holds";
import { longDay } from "../dates";
import { DEPOSIT } from "../pricing";
import { spaceNames } from "../venue";
import { isDemo } from "./people";

/** Without a key the website shows its own test checkout page instead of Stripe's. */
export const stripeIsOn = () => Boolean(process.env.STRIPE_SECRET_KEY);

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  // Everybody can open the demo, so a live key, which takes real money, works only for a venue with its own tables.
  if (!(isDemo() ? /^(sk|rk)_test_/ : /^(sk|rk)_(test|live)_/).test(key)) throw new Error("STRIPE_SECRET_KEY must be a test mode key here.");
  return new Stripe(key);
}

/** Returns the address of the page where the customer pays the deposit. */
export async function startCheckout(hold: Hold, site: string): Promise<string> {
  const page = `${site}/hold/${hold.token}`;
  if (!stripeIsOn()) return `${page}/checkout`;
  const session = await stripeClient().checkout.sessions.create(
    {
      mode: "payment",
      customer_email: hold.contact.email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: DEPOSIT,
          product_data: { name: "Refundable deposit", description: `${spaceNames[hold.package.space]}, ${longDay(hold.package.date)}` },
        },
      }],
      metadata: { token: hold.token },
      success_url: `${site}/api/holds/${hold.token}/return?session={CHECKOUT_SESSION_ID}`,
      cancel_url: page,
      // Stripe runs on the real clock, unlike the sample data. 31 minutes keeps us above its 30 minute floor.
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    },
    { idempotencyKey: `checkout-${hold.token}` },
  );
  if (!session.url) throw new Error("Stripe returned no checkout address.");
  return session.url;
}

type PaidSession = { token: string; paymentId?: string };

/** Reads a checkout session; null while it is not paid. */
export function paidSession(session: Pick<Stripe.Checkout.Session, "payment_status" | "metadata" | "payment_intent">): PaidSession | null {
  if (session.payment_status !== "paid" || !session.metadata?.token) return null;
  const payment = session.payment_intent;
  return { token: session.metadata.token, paymentId: typeof payment === "string" ? payment : payment?.id };
}

/** Sample holds and test checkout payments have no Stripe payment, so there is nothing to send back. */
export async function sendRefund(hold: Hold) {
  if (!hold.paymentId) return;
  await stripeClient().refunds.create({ payment_intent: hold.paymentId }, { idempotencyKey: `refund-${hold.id}` });
}
