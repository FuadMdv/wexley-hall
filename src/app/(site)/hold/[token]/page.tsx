import { ArrowRight, CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EventSummary } from "@/components/site/EventSummary";
import { HoldTime } from "@/components/site/HoldTime";
import { NOW } from "@/lib/clock";
import { moment, titleDay } from "@/lib/dates";
import { holdState, hoursLeft, type Hold } from "@/lib/holds";
import { customerHold } from "@/lib/server/customerHold";
import { stripeIsOn } from "@/lib/server/payments";

export const metadata: Metadata = { title: "Your hold", robots: { index: false } };

const depositWords = { none: "Not needed", waiting: "Not paid yet", paid: "$500 paid", refunded: "$500 sent back" };

export default async function HoldStatusPage({ params }: { params: Promise<{ token: string }> }) {
  const hold = await customerHold((await params).token);
  const state = holdState(hold, NOW);
  return (
    <div className="wrap hold">
      <section>
        <Status hold={hold} />
        {state === "paying" && !stripeIsOn() && <Link className="btn btn-primary" href={`/hold/${hold.token}/checkout`}>Pay the deposit <ArrowRight /></Link>}
        {state === "held" && <Link className="btn" href="/tour"><CalendarDays /> Book a tour</Link>}
        {state === "expired" && <Link className="btn btn-primary" href="/check"><CalendarDays /> Check a date</Link>}
      </section>
      <EventSummary package={hold.package} quote={hold.quote} deposit={depositWords[hold.deposit]} />
    </div>
  );
}

/** Where the hold stands, in one sentence, and what happens next. */
function Status({ hold }: { hold: Hold }) {
  const day = titleDay(hold.package.date);
  const until = moment(hold.expiresAt);
  switch (holdState(hold, NOW)) {
    case "held":
      return (
        <>
          <h1>{day} is yours for now</h1>
          <p className="lead">Keep this page. It always shows where your date stands.</p>
          <HoldTime left={hoursLeft(hold, NOW)} end={hold.expiresAt} />
          <ul className="next-steps">
            <li><b>We send the contract</b><span>To {hold.contact.email}, from the events office</span></li>
            <li><b>You sign it before the hold ends</b><span>{hold.deposit === "paid" ? "Your $500 counts toward the total" : "No deposit is needed"}</span></li>
            <li><b>The date is booked</b><span>Then we plan the menu together</span></li>
          </ul>
        </>
      );
    case "paying":
      return <><h1>{day} is waiting for your deposit</h1><p className="lead">We keep it until {until}. If you have just paid, open this page again in a minute.</p></>;
    case "booked":
      return <><h1>{day} is booked</h1><p className="lead">Your contract is signed. We will be in touch about the menu.</p></>;
    default:
      return <><h1>This hold has ended</h1><p className="lead">{hold.deposit === "paid" ? "We are sending your deposit back in full." : "Nothing more is due."}</p></>;
  }
}
