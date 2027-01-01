import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { greeting, today } from "@/lib/clock";
import { longDay } from "@/lib/dates";
import type { Home } from "@/lib/server/home";
import type { Person } from "@/lib/server/people";
import { OfficeHead } from "../OfficeHead";
import { HoldsLeft } from "./HoldsLeft";
import { MonthProfits } from "./MonthProfits";
import { NextEvenings } from "./NextEvenings";
import { QuoteScenes } from "./QuoteScenes";

const waiting = (count: number) => (count === 0 ? "No quote waits." : count === 1 ? "One quote waits for an answer." : `${count} quotes wait for an answer.`);

/** The quote that waits, with its room and its price. Around it the holds, the money of the year and the next evenings. */
export function OfficeHome({ person, home: { evenings, quotes, holds, months } }: { person: Person; home: Home }) {
  return (
    <>
      <OfficeHead title={`${greeting()}, ${person.name.split(" ")[0]}`} note={`${longDay(today())}. ${waiting(quotes.length)}`}>
        <Link className="btn btn-primary" href="/office/calendar"><CalendarDays /> Open the calendar</Link>
      </OfficeHead>
      <div className="home">
        {quotes.length > 0 && <QuoteScenes quotes={quotes} isOwner={person.isOwner} />}
        <HoldsLeft holds={holds} />
        <MonthProfits months={months} />
        <NextEvenings evenings={evenings} />
      </div>
    </>
  );
}
