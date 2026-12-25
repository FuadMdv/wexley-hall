import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { TestPayment } from "@/components/site/TestPayment";
import { NOW } from "@/lib/clock";
import { fullDay } from "@/lib/dates";
import { HOLD_HOURS, holdState } from "@/lib/holds";
import { customerHold } from "@/lib/server/customerHold";
import { stripeIsOn } from "@/lib/server/payments";
import { spaceNames } from "@/lib/venue";

export const metadata: Metadata = { title: "Test checkout", robots: { index: false } };

/** Stands in for Stripe when there is no key, so the whole path can be tried. */
export default async function TestCheckoutPage({ params }: { params: Promise<{ token: string }> }) {
  if (stripeIsOn()) notFound();
  const hold = await customerHold((await params).token);
  if (holdState(hold, NOW) !== "paying") redirect(`/hold/${hold.token}`);
  return (
    <div className="wrap checkout">
      <section className="summary">
        <h1>Test checkout</h1>
        <p>No card is asked for and no money moves. With a Stripe test key, this step opens on Stripe instead.</p>
        <strong>$500<small>Refundable deposit</small></strong>
        <dl className="ledger">
          <div><dt>Room</dt><dd>{spaceNames[hold.package.space]}</dd></div>
          <div><dt>Date</dt><dd>{fullDay(hold.package.date)}</dd></div>
          <div><dt>Kept for you</dt><dd>{HOLD_HOURS} hours</dd></div>
        </dl>
        <TestPayment token={hold.token} />
      </section>
    </div>
  );
}
