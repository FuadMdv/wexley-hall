import { leadDetails, profitReport, type LeadDetail, type ProfitReport, type TriedQuote } from "./office";
import type { Person } from "./people";

/** The office home: what the finished events earned, and the quotes that wait for a decision. */

/** Only people who see profit have a home, so the money is always there. */
export type OpenQuote = Pick<LeadDetail, "lead" | "dateIsFree"> & { drafted: Required<TriedQuote> };

export type Home = {
  finished: ProfitReport;
  ahead: ProfitReport;
  quotes: OpenQuote[];
};

export async function officeHome(person: Person): Promise<Home> {
  const [finished, ahead, quotes] = await Promise.all([profitReport("finished"), profitReport("ahead"), openQuotes(person)]);
  return { finished, ahead, quotes };
}

/** New leads for everyone who prices them. The owner also gets the quotes that wait for the owner's word. */
async function openQuotes(person: Person): Promise<OpenQuote[]> {
  const waits = ({ lead, drafted }: LeadDetail) => lead.status === "New" || (person.isOwner && drafted.approval === "asked");
  return (await leadDetails(person)).filter(waits).flatMap(({ lead, dateIsFree, drafted: { money, ...price } }) =>
    money ? [{ lead, dateIsFree, drafted: { ...price, money } }] : [],
  );
}
