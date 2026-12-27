import type { Home } from "@/lib/server/home";
import type { Person } from "@/lib/server/people";
import { OfficeHead } from "../OfficeHead";
import { NextEvenings } from "./NextEvenings";
import { QuoteScenes } from "./QuoteScenes";

/** The hall set for the party that waits for a price, and the evenings that are already booked. */
export function OfficeHome({ person, home: { evenings, quotes } }: { person: Person; home: Home }) {
  return (
    <>
      {quotes.length > 0 ? <QuoteScenes quotes={quotes} isOwner={person.isOwner} /> : <OfficeHead title="No quotes are waiting" />}
      <NextEvenings evenings={evenings} />
    </>
  );
}
