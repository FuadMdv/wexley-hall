import { TODAY } from "../clock";
import { addMonths, monthOf } from "../dates";
import { calendarMonth, leadDetails, profitReport, type CalendarEntry, type LeadDetail, type ProfitReport, type TriedQuote } from "./office";
import type { Person } from "./people";

/** The office home: what the finished events earned, and the quotes that wait for a decision. */

/** Only people who see profit have a home, so the money is always there. */
export type OpenQuote = Pick<LeadDetail, "lead" | "dateIsFree"> & { drafted: Required<TriedQuote> };

export type Home = {
  finished: ProfitReport;
  ahead: ProfitReport;
  /** Events and holds from today on, for the board of the rooms. */
  board: CalendarEntry[];
  quotes: OpenQuote[];
};

export async function officeHome(person: Person): Promise<Home> {
  const [finished, ahead, board, quotes] = await Promise.all([profitReport("finished"), profitReport("ahead"), comingEntries(person), openQuotes(person)]);
  return { finished, ahead, board, quotes };
}

/** This month and the next one. A calendar month also shows days of its neighbors, so an entry can come twice. */
async function comingEntries(person: Person): Promise<CalendarEntry[]> {
  const thisMonth = monthOf(TODAY);
  const months = await Promise.all([thisMonth, addMonths(thisMonth, 1)].map((month) => calendarMonth(month, person)));
  const byId = new Map(months.flatMap(({ entries }) => entries).map((entry) => [entry.id, entry]));
  return [...byId.values()].filter(({ date }) => date >= TODAY);
}

/** New leads for everyone who prices them. The owner also gets the quotes that wait for the owner's word. */
async function openQuotes(person: Person): Promise<OpenQuote[]> {
  const waits = ({ lead, drafted }: LeadDetail) => lead.status === "New" || (person.isOwner && drafted.approval === "asked");
  return (await leadDetails(person)).filter(waits).flatMap(({ lead, dateIsFree, drafted: { money, ...price } }) =>
    money ? [{ lead, dateIsFree, drafted: { ...price, money } }] : [],
  );
}
