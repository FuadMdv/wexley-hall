import type { Metadata } from "next";
import Link from "next/link";
import { EventSummary } from "@/components/site/EventSummary";
import { HoldForm } from "@/components/site/HoldForm";
import { HoldTime } from "@/components/site/HoldTime";
import { packageFrom, type Search } from "@/lib/address";
import { NOW } from "@/lib/clock";
import { titleDay } from "@/lib/dates";
import { HOLD_HOURS, holdEnd } from "@/lib/holds";
import { quote } from "@/lib/pricing";
import { packageQuery } from "@/lib/venue";

export const metadata: Metadata = { title: "Hold the date" };

export default async function HoldPage({ searchParams }: { searchParams: Promise<Search> }) {
  const chosen = packageFrom(await searchParams);
  return (
    <div className="wrap hold">
      <section>
        <h1>Keep {titleDay(chosen.date)} for {HOLD_HOURS} hours</h1>
        <p className="lead">Nobody else can take it while you decide. If you do not book, we send the $500 back in full.</p>
        <HoldTime left={HOLD_HOURS} end={holdEnd(NOW)} />
        <HoldForm package={chosen} />
      </section>
      <EventSummary package={chosen} quote={quote(chosen)}>
        <Link href={`/build?${packageQuery(chosen)}`}>Change the event</Link>
      </EventSummary>
    </div>
  );
}
