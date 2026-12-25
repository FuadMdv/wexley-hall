import { TODAY } from "@/lib/clock";
import { longDay } from "@/lib/dates";
import type { Home } from "@/lib/server/home";
import type { Person } from "@/lib/server/people";
import { OfficeHead } from "../OfficeHead";
import { Figures } from "./Figures";
import { QuoteDesk } from "./QuoteDesk";
import { YearCard } from "./YearCard";

/** The morning of the person who prices events: what the hall earns, and what to quote the new lead. */
export function OfficeHome({ person, home: { finished, ahead, quotes } }: { person: Person; home: Home }) {
  return (
    <>
      <OfficeHead title={`Good morning, ${person.name.split(" ")[0]}`} note={`${longDay(TODAY)}. ${quotes.length === 0 ? "No quote waits" : quotes.length === 1 ? "One quote waits" : `${quotes.length} quotes wait`} for you.`} />
      <div className="home-blocks">
        <Figures report={finished} />
        <YearCard events={[...finished.events, ...ahead.events]} />
        <QuoteDesk quotes={quotes} isOwner={person.isOwner} />
      </div>
    </>
  );
}
