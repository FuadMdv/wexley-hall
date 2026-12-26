import { TODAY } from "@/lib/clock";
import { longDay, monthName, monthOf } from "@/lib/dates";
import type { Home } from "@/lib/server/home";
import type { Person } from "@/lib/server/people";
import { OfficeHead } from "../OfficeHead";
import { Figures } from "./Figures";
import { QuoteDesk } from "./QuoteDesk";
import { RoomBoard } from "./RoomBoard";
import { YearCard } from "./YearCard";

const headline = (events: Home["ahead"]["events"]) => {
  const left = events.filter(({ date }) => monthOf(date) === monthOf(TODAY)).length;
  return `${left} ${left === 1 ? "event" : "events"} left in ${monthName(monthOf(TODAY)).split(" ")[0]}`;
};

/** The morning of the person who prices events: who comes next, what to quote the new lead, and what the hall earns. */
export function OfficeHome({ person, home: { finished, ahead, board, quotes } }: { person: Person; home: Home }) {
  return (
    <>
      <OfficeHead title={headline(ahead.events)} note={`${longDay(TODAY)}. ${quotes.length === 0 ? "No quote waits" : quotes.length === 1 ? "One quote waits" : `${quotes.length} quotes wait`} for you.`} />
      <div className="home-blocks">
        <RoomBoard entries={board} />
        <QuoteDesk quotes={quotes} isOwner={person.isOwner} />
        <YearCard events={[...finished.events, ...ahead.events]} />
        <Figures report={finished} />
      </div>
    </>
  );
}
