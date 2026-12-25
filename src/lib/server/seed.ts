import { TODAY } from "../clock";
import { holdEnd, type Hold } from "../holds";
import { DEPOSIT, quote } from "../pricing";
import { suggestPackage } from "../suggest";
import type { EventType, Package, SpaceId } from "../venue";
import { actualsFromPlan, type Actuals } from "./costs";
import type { Approval, Booking, Lead, LeadStatus, Records } from "./records";
import { addMinutes, usualStart } from "./staffing";

/** Sample records. People and companies are made up. Prices and costs come from the same code the app uses. */

type Row = {
  short: string;
  name: string;
  person: string;
  type: EventType;
  date: string;
  space: SpaceId;
  guests: number;
  change?: Partial<Package>;
  startsAt?: string;
  discount?: number;
  /** What came out differently from the plan. An empty object: the event went exactly as planned. */
  real?: Real;
  cancelled?: Booking["cancelled"];
};

type Real = {
  /** Minutes the event ran over. The whole team stays for them. */
  late?: number;
  /** Guests who came, when it was not the agreed number. */
  guests?: number;
  /** The food and drinks bill, and the venue costs, against the plan: 1.05 is 5% more. */
  food?: number;
  venue?: number;
  extrasBilled?: number;
};

const bookingRows: Row[] = [
  { short: "Pell Okafor", name: "Pell and Okafor", person: "Simone Pell", type: "wedding", date: "2026-01-10", space: "main-hall", guests: 110, real: { late: 30, food: 0.98 } },
  { short: "Cordell", name: "Cordell Legal training day", person: "Dana Cordell", type: "conference", date: "2026-01-15", space: "loft", guests: 60, real: { food: 1.03 } },
  { short: "Tennbrook", name: "Tennbrook Software dinner", person: "Iris Calloway", type: "company-dinner", date: "2026-01-23", space: "loft", guests: 64, real: { late: 30 } },
  { short: "Birch Audio", name: "Birch Audio speaker launch", person: "Theo Birch", type: "launch", date: "2026-01-31", space: "main-hall", guests: 140, real: { late: 105, food: 1.05, venue: 1.08 } },
  { short: "Amari Stone", name: "Amari and Stone", person: "Leah Amari", type: "wedding", date: "2026-02-07", space: "main-hall", guests: 150, real: { late: 15, food: 1.01 } },
  { short: "Verity Homes", name: "Verity Homes awards dinner", person: "Colin Marsh", type: "company-dinner", date: "2026-02-13", space: "main-hall", guests: 120, real: { food: 0.97 } },
  { short: "Foley Grant", name: "Foley and Grant", person: "Erin Foley", type: "wedding", date: "2026-02-14", space: "loft", guests: 62, real: { late: 30, venue: 1.02 } },
  { short: "Nimble Bikes", name: "Nimble Bikes spring launch", person: "Omar Haddad", type: "launch", date: "2026-02-20", space: "loft", guests: 80, real: { late: 75, food: 1.04 } },
  { short: "Nurses", name: "Midstate Nurses conference", person: "Gail Whitcomb", type: "conference", date: "2026-02-26", space: "main-hall", guests: 180, real: { late: 15, food: 0.98, venue: 1.04 } },
  { short: "Hale 50th", name: "Marcus Hale's 50th birthday", person: "Joan Hale", type: "party", date: "2026-02-28", space: "loft", guests: 70, real: { food: 1.06 } },
  { short: "Larkin Credit", name: "Larkin Credit Union dinner", person: "Paul Etter", type: "company-dinner", date: "2026-03-06", space: "main-hall", guests: 160, real: { late: 15 } },
  { short: "Boone Alvarez", name: "Boone and Alvarez", person: "Carla Alvarez", type: "wedding", date: "2026-03-07", space: "main-hall", guests: 170, real: { late: 45, food: 1.02 } },
  { short: "Ortiz family", name: "Ortiz family reunion", person: "Ruben Ortiz", type: "party", date: "2026-03-08", space: "loft", guests: 55, real: {} },
  { short: "Webb Tanaka", name: "Webb and Tanaka", person: "Jun Tanaka", type: "wedding", date: "2026-03-14", space: "loft", guests: 72, real: { food: 1.02 } },
  { short: "Clearwell", name: "Clearwell Skincare launch", person: "Mina Croft", type: "launch", date: "2026-03-19", space: "loft", guests: 70, real: { late: 60, venue: 1.03 } },
  { short: "Dunn Ferrer", name: "Dunn and Ferrer", person: "Alice Dunn", type: "wedding", date: "2026-03-21", space: "main-hall", guests: 140, real: { food: 0.99 } },
  { short: "Price Hollis", name: "Price and Hollis", person: "Nate Hollis", type: "wedding", date: "2026-03-22", space: "main-hall", guests: 120, real: { late: 15 } },
  { short: "Sayer Kim", name: "Sayer and Kim", person: "Grace Kim", type: "wedding", date: "2026-03-28", space: "main-hall", guests: 180, real: { late: 30, food: 1.01, venue: 1.02 } },
  { short: "Planners", name: "State Planners Association day", person: "Henry Voss", type: "conference", date: "2026-04-09", space: "main-hall", guests: 210, real: { food: 1.02 } },
  { short: "Goodlet Bank", name: "Goodlet Bank client dinner", person: "Tara Goodlet", type: "company-dinner", date: "2026-04-10", space: "main-hall", guests: 130, real: {} },
  { short: "Maddox Shaw", name: "Maddox and Shaw", person: "Bea Maddox", type: "wedding", date: "2026-04-11", space: "main-hall", guests: 190, real: { late: 30 } },
  { short: "Everett Diaz", name: "Everett and Diaz", person: "Lucia Diaz", type: "wedding", date: "2026-04-18", space: "whole", guests: 240, startsAt: "16:00", discount: 10, change: { hours: 9 }, real: { late: 45, guests: 262, food: 1.03, venue: 1.05 } },
  { short: "Novak 80th", name: "Anna Novak's 80th birthday", person: "Peter Novak", type: "party", date: "2026-04-19", space: "loft", guests: 48, real: {} },
  { short: "Juniper Gin", name: "Juniper Row Gin launch", person: "Sadie Rowe", type: "launch", date: "2026-04-24", space: "courtyard", guests: 110, real: { late: 90, food: 1.1, venue: 1.04 } },
  { short: "Lowell Park", name: "Lowell and Park", person: "Min Park", type: "wedding", date: "2026-04-25", space: "main-hall", guests: 160, real: { late: 15, guests: 171, extrasBilled: 99000 } },
  { short: "Hobbs Meyer", name: "Hobbs and Meyer", person: "Dale Hobbs", type: "wedding", date: "2026-05-01", space: "main-hall", guests: 150, real: { food: 1.01 } },
  { short: "Keane Russo", name: "Keane and Russo", person: "Tess Keane", type: "wedding", date: "2026-05-02", space: "main-hall", guests: 200, startsAt: "19:00", real: { late: 30, guests: 214, food: 1.02 } },
  { short: "Ellis Trent", name: "Ellis and Trent", person: "Ivy Trent", type: "wedding", date: "2026-05-03", space: "main-hall", guests: 130, real: {} },
  { short: "Pike Studio", name: "Pike Studio architects dinner", person: "Rowan Pike", type: "company-dinner", date: "2026-05-08", space: "loft", guests: 56, real: { late: 15 } },
  { short: "Garner Singh", name: "Garner and Singh", person: "Asha Singh", type: "wedding", date: "2026-05-09", space: "main-hall", guests: 175, real: { late: 15, food: 1.02 } },
  { short: "Trailhead", name: "Trailhead Outdoor launch", person: "Cole Barrett", type: "launch", date: "2026-05-14", space: "main-hall", guests: 150, discount: 3, change: { menu: "family", hours: 7 }, real: { late: 180, food: 1.03 } },
  { short: "Yates Burke", name: "Yates and Burke", person: "Holly Yates", type: "wedding", date: "2026-05-16", space: "main-hall", guests: 165, real: {} },
  { short: "Lam family", name: "Lam family anniversary", person: "Vivian Lam", type: "party", date: "2026-05-17", space: "courtyard", guests: 64, real: { food: 1.03 } },
  { short: "Cordell", name: "Cordell Legal training day", person: "Dana Cordell", type: "conference", date: "2026-05-21", space: "loft", guests: 88, real: {} },
  { short: "Norris Vega", name: "Norris and Vega", person: "Luis Vega", type: "wedding", date: "2026-05-23", space: "main-hall", guests: 140, real: { late: 45, guests: 128 } },
  { short: "Harpeth", name: "Harpeth Health staff dinner", person: "Kim Adair", type: "company-dinner", date: "2026-05-29", space: "main-hall", guests: 180, real: { food: 1.01 } },
  // Held on Saturday. The office has not entered the final costs yet.
  { short: "Banks Ito", name: "Banks and Ito", person: "Naomi Ito", type: "wedding", date: "2026-05-30", space: "main-hall", guests: 210 },

  { short: "Lark Paper", name: "Lark Paper autumn line", person: "Fern Lark", type: "launch", date: "2026-06-04", space: "loft", guests: 90 },
  { short: "Cumberland", name: "Cumberland Dental Group dinner", person: "Ravi Menon", type: "company-dinner", date: "2026-06-05", space: "main-hall", guests: 150 },
  { short: "Harmon Reyes", name: "Harmon and Reyes", person: "Elena Reyes", type: "wedding", date: "2026-06-06", space: "main-hall", guests: 160 },
  { short: "Vance 40th", name: "Tyler Vance's 40th birthday", person: "Kira Vance", type: "party", date: "2026-06-06", space: "courtyard", guests: 70 },
  { short: "Osei family", name: "Osei family graduation", person: "Abena Osei", type: "party", date: "2026-06-07", space: "loft", guests: 58 },
  { short: "Libraries", name: "City Libraries conference", person: "Martha Quill", type: "conference", date: "2026-06-10", space: "main-hall", guests: 220 },
  { short: "Iyer Quinn", name: "Iyer and Quinn", person: "Maya Iyer", type: "wedding", date: "2026-06-12", space: "main-hall", guests: 140 },
  { short: "Boyd Lin", name: "Boyd and Lin", person: "Cass Boyd", type: "wedding", date: "2026-06-13", space: "loft", guests: 74 },
  { short: "Tennbrook", name: "Tennbrook Software summer dinner", person: "Iris Calloway", type: "company-dinner", date: "2026-06-17", space: "loft", guests: 64 },
  { short: "Fennel Foods", name: "Fennel Foods launch", person: "Gus Fennel", type: "launch", date: "2026-06-19", space: "courtyard", guests: 120 },
  { short: "Castellan Moore", name: "Castellan and Moore", person: "Ana Castellan", type: "wedding", date: "2026-06-20", space: "whole", guests: 260 },
  { short: "Doyle Pruitt", name: "Doyle and Pruitt", person: "Sam Pruitt", type: "wedding", date: "2026-06-21", space: "main-hall", guests: 120 },
  { short: "Cordell", name: "Cordell Legal partner day", person: "Dana Cordell", type: "conference", date: "2026-06-23", space: "loft", guests: 70 },
  { short: "Weller Choi", name: "Weller and Choi", person: "Hana Choi", type: "wedding", date: "2026-06-27", space: "loft", guests: 68 },
  { short: "Abrams Neal", name: "Abrams and Neal", person: "Ruth Neal", type: "wedding", date: "2026-07-11", space: "main-hall", guests: 170 },
  { short: "Kettle Coffee", name: "Kettle Coffee ten years", person: "Noor Aziz", type: "party", date: "2026-07-17", space: "courtyard", guests: 80 },
  { short: "Frost Bell", name: "Frost and Bell", person: "Drew Bell", type: "wedding", date: "2026-07-18", space: "main-hall", guests: 150 },
  { short: "Sims Laurent", name: "Sims and Laurent", person: "Chloe Laurent", type: "wedding", date: "2026-08-08", space: "main-hall", guests: 180 },
  { short: "Kerr Medina", name: "Kerr and Medina", person: "Pilar Medina", type: "wedding", date: "2026-08-22", space: "loft", guests: 76 },
  { short: "Rhodes Akin", name: "Rhodes and Akin", person: "Tola Akin", type: "wedding", date: "2026-09-05", space: "main-hall", guests: 190 },
  { short: "Verity Homes", name: "Verity Homes partner dinner", person: "Colin Marsh", type: "company-dinner", date: "2026-09-11", space: "main-hall", guests: 140 },
  { short: "Blum Carver", name: "Blum and Carver", person: "Jess Carver", type: "wedding", date: "2026-09-12", space: "whole", guests: 280 },
  { short: "Stroud Nash", name: "Stroud and Nash", person: "Wes Nash", type: "wedding", date: "2026-09-19", space: "main-hall", guests: 160 },
  { short: "Hyde Romero", name: "Hyde and Romero", person: "Ines Romero", type: "wedding", date: "2026-10-03", space: "main-hall", guests: 200 },
  { short: "Tate Wilder", name: "Tate and Wilder", person: "Quinn Tate", type: "wedding", date: "2026-10-10", space: "main-hall", guests: 150 },

  // A small board day that earns more in an hour than the big Everett and Diaz wedding.
  { short: "Harlow", name: "Harlow Partners board day", person: "Edith Harlow", type: "conference", date: "2026-04-17", space: "loft", guests: 60, change: { layout: "seated", hours: 4, menu: "plated", bar: "beer-wine", barHours: 3, stage: false, linens: true }, real: { food: 0.98 } },
  { short: "Orchard", name: "Orchard Realty dinner", person: "Lyle Benton", type: "company-dinner", date: "2026-03-27", space: "main-hall", guests: 120, cancelled: { on: "2026-03-20", feeKept: 480000, food: 186000, hired: 24000 } },
  // Called off in May, so the hall is on hold for someone else on this day.
  { short: "Marlow Reed", name: "Marlow and Reed", person: "Jude Marlow", type: "wedding", date: "2026-06-14", space: "main-hall", guests: 140, cancelled: { on: "2026-05-12", feeKept: 650000, food: 0, hired: 42000 } },
];

const packageOf = (row: Row): Package => ({ ...suggestPackage(row), ...row.change });
const emailOf = (person: string) => `${person.toLowerCase().replace(/[^a-z]+/g, ".")}@mail.example`;
const isPrivate = (type: EventType) => type === "wedding" || type === "party";

/** Bills are entered in whole dollars. */
const bill = (cents: number, factor: number) => Math.round((cents * factor) / 100) * 100;

function toActuals(chosen: Package, startsAt: string, { late = 0, guests = chosen.guests, food = 1, venue = 1, extrasBilled = 0 }: Real): Actuals {
  // The team was hired for the agreed guests; food, wear and hired items follow the people who came.
  const { shifts, endedAt } = actualsFromPlan(chosen, startsAt);
  const came = actualsFromPlan({ ...chosen, guests }, startsAt);
  const { cleaning, utilities, wear, hired } = came.venue;
  return {
    guests, extrasBilled,
    endedAt: addMinutes(endedAt, late),
    shifts: shifts.map((shift) => ({ ...shift, to: addMinutes(shift.to, late) })),
    food: bill(came.food, food), drinks: bill(came.drinks, food),
    venue: { cleaning: bill(cleaning, venue), utilities: bill(utilities, venue), wear: bill(wear, venue), hired: bill(hired, venue) },
  };
}

function toBooking(row: Row, index: number): Booking {
  const chosen = packageOf(row);
  const startsAt = row.startsAt ?? usualStart[row.type];
  return {
    id: `B-${201 + index}`,
    shortName: row.short,
    name: row.name,
    contact: { name: row.person, email: emailOf(row.person) },
    package: chosen,
    quote: quote(chosen, row.discount),
    startsAt,
    depositPaid: isPrivate(row.type) ? DEPOSIT : 0,
    actuals: row.date < TODAY && row.real ? toActuals(chosen, startsAt, row.real) : undefined,
    cancelled: row.cancelled,
  };
}

type LeadRow = Row & { status: LeadStatus; source: Lead["source"]; received: string; note: string; company?: string; tour?: Lead["tour"]; approval?: Approval };

const leadRows: LeadRow[] = [
  { short: "", name: "Kendall and Marsh", person: "Priya Kendall", type: "wedding", date: "2026-06-13", space: "main-hall", guests: 120, status: "New", source: "Website", received: "2026-06-02T08:55:00-05:00", note: "We lost our first venue last week. Is June 13 really still open?" },
  { short: "", name: "Sutter and Walsh", person: "Megan Sutter", type: "wedding", date: "2026-06-27", space: "main-hall", guests: 180, status: "Holding", source: "Website", received: "2026-06-02T08:40:00-05:00", note: "" },
  { short: "", name: "Ridgeline Credit dinner", person: "Owen Pratt", company: "Ridgeline Credit", type: "company-dinner", date: "2026-06-26", space: "main-hall", guests: 140, status: "Contract sent", source: "Phone", received: "2026-06-01T11:00:00-05:00", note: "Four guests are vegan. Wants the invoice split in two." },
  { short: "", name: "Abbott and Nakamura", person: "Rei Nakamura", type: "wedding", date: "2026-06-14", space: "main-hall", guests: 130, status: "Holding", source: "Website", received: "2026-05-31T15:20:00-05:00", note: "Would like to walk through the hall with the florist." },
  { short: "", name: "Tully Coffee launch", person: "Bryn Tully", company: "Tully Coffee", type: "launch", date: "2026-06-25", space: "courtyard", guests: 100, status: "Holding", source: "Website", received: "2026-05-30T16:30:00-05:00", note: "Needs power for two espresso machines." },
  { short: "", name: "Civic Arts fundraiser", person: "Della Royce", company: "Civic Arts", type: "company-dinner", date: "2026-09-25", space: "main-hall", guests: 200, status: "Tour booked", source: "Website", received: "2026-05-29T10:05:00-05:00", note: "", tour: { date: "2026-06-04", time: "2:00 PM" }, discount: 25, approval: { state: "asked", askedBy: "Eli Barnes", askedAt: "2026-06-01T16:20:00-05:00" } },
  { short: "", name: "Dorsey and Finch", person: "Kate Dorsey", type: "wedding", date: "2026-07-25", space: "main-hall", guests: 150, status: "Holding", source: "Website", received: "2026-05-28T17:45:00-05:00", note: "" },
  { short: "", name: "Mabry family reunion", person: "Lonnie Mabry", type: "party", date: "2026-08-15", space: "courtyard", guests: 85, status: "Quoted", source: "Phone", received: "2026-05-27T13:10:00-05:00", note: "Asked for a buffet with two smoked meats." },
  { short: "", name: "Pinnacle Dental seminar", person: "Joel Ames", company: "Pinnacle Dental", type: "conference", date: "2026-07-16", space: "loft", guests: 90, status: "Quoted", source: "Website", received: "2026-05-26T09:30:00-05:00", note: "", approval: { state: "approved", askedBy: "Eli Barnes", askedAt: "2026-05-26T11:00:00-05:00", decidedBy: "Ruth Wexley", decidedAt: "2026-05-26T15:45:00-05:00" } },
];

function toLead(row: LeadRow, index: number): Lead {
  const chosen = packageOf(row);
  return {
    id: `L-${61 + index}`,
    name: row.name,
    contact: { name: row.person, email: emailOf(row.person), company: row.company },
    package: chosen,
    quote: quote(chosen, row.discount),
    status: row.status,
    approval: row.approval,
    source: row.source,
    receivedAt: row.received,
    note: row.note,
    tour: row.tour,
  };
}

export function seedRecords(): Records {
  const leads = leadRows.map(toLead);
  const holds = leads
    .filter((lead) => lead.status === "Holding" || lead.status === "Contract sent")
    .map((lead, index): Hold => ({
      id: `H-${41 + index}`,
      token: `sample-hold-${41 + index}`,
      package: lead.package,
      quote: lead.quote,
      contact: lead.contact,
      leadId: lead.id,
      createdAt: lead.receivedAt,
      expiresAt: holdEnd(new Date(lead.receivedAt)),
      deposit: lead.source === "Website" ? "paid" : "none",
    }));
  return { bookings: bookingRows.map(toBooking), holds, leads, settings: { marginFloorPercent: 15 } };
}
