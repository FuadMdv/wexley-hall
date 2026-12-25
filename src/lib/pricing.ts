import { dayKind, type DayKind } from "./dates";
import { barNames, chairNames, guestsByRoom, layoutNames, menuNames, soundNames, spaceNames, type Package, type SpaceId } from "./venue";

type ByDay = Record<DayKind, number>;
type Season = "peak" | "standard" | "quiet";

/**
 * The public price list, in cents. A quote remembers the version it was made with,
 * and a booking keeps its own quote, so a new price list never changes an agreed price.
 */
export const priceList = {
  version: "2026-1",
  room: {
    "main-hall": { saturday: 680000, friday: 520000, sunday: 460000, weekday: 340000 },
    loft: { saturday: 260000, friday: 210000, sunday: 190000, weekday: 150000 },
    courtyard: { saturday: 180000, friday: 150000, sunday: 130000, weekday: 90000 },
    whole: { saturday: 980000, friday: 760000, sunday: 670000, weekday: 510000 },
  } satisfies Record<SpaceId, ByDay>,
  /** Least a customer spends before service and tax. Below it, the difference is added as its own line. */
  minimum: {
    "main-hall": { saturday: 1800000, friday: 1200000, sunday: 1000000, weekday: 600000 },
    loft: { saturday: 600000, friday: 450000, sunday: 400000, weekday: 200000 },
    courtyard: { saturday: 500000, friday: 350000, sunday: 300000, weekday: 150000 },
    whole: { saturday: 3000000, friday: 2200000, sunday: 1800000, weekday: 1000000 },
  } satisfies Record<SpaceId, ByDay>,
  season: { peak: 1, standard: 0.9, quiet: 0.75 } satisfies Record<Season, number>,
  includedHours: 6,
  extraHour: { "main-hall": 45000, loft: 20000, courtyard: 15000, whole: 70000 } satisfies Record<SpaceId, number>,
  menu: { none: 0, canapes: 3400, buffet: 4800, family: 6200, plated: 7800 },
  barPerHour: { none: 0, soft: 300, "beer-wine": 900, full: 1300 },
  chair: { standard: 0, crossback: 600 },
  linenPerTable: 2800,
  danceFloor: 90000,
  stage: 80000,
  sound: { none: 0, speakers: 35000, projector: 60000 },
  serviceRate: 0.2,
  taxRate: 0.0925,
};

/** The most the office can take off a quote, in whole percents. */
export const MAX_DISCOUNT_PERCENT = 40;

export const DEPOSIT = 50000;

/** April to June, September and October are peak. January and February are quiet. */
export function seasonOf(day: string): Season {
  const month = Number(day.slice(5, 7));
  if ([4, 5, 6, 9, 10].includes(month)) return "peak";
  return month <= 2 ? "quiet" : "standard";
}

const onDay = (prices: ByDay, day: string) => Math.round(prices[dayKind(day)] * priceList.season[seasonOf(day)]);
export const roomPrice = (space: SpaceId, day: string) => onDay(priceList.room[space], day);
export const minimumSpend = (space: SpaceId, day: string) => onDay(priceList.minimum[space], day);

export const TABLE_SEATS = 10;
/** Counted room by room: with the whole venue, a table cannot be shared between two rooms. */
export const tablesFor = (p: Pick<Package, "space" | "layout" | "guests">) =>
  guestsByRoom(p.space, p.layout, p.guests).reduce((sum, part) => sum + Math.ceil(part.guests / TABLE_SEATS), 0);

export type IncomeGroup = "rooms" | "catering" | "bar" | "rentals" | "discount";
export type QuoteLine = { group: IncomeGroup; label: string; detail: string; cents: number };
export type Quote = {
  priceVersion: string;
  lines: QuoteLine[];
  /** Given by the office. The public site always quotes the full price. */
  discountPercent: number;
  subtotal: number;
  service: number;
  tax: number;
  total: number;
  perGuest: number;
};

const dayWords: Record<DayKind, string> = { saturday: "Saturday", friday: "Friday", sunday: "Sunday", weekday: "Monday to Thursday" };
const seasonWords: Record<Season, string> = { peak: "", standard: ", 10% season discount", quiet: ", 25% winter discount" };

export function quote(p: Package, discountPercent = 0): Quote {
  const lines: QuoteLine[] = [];
  const add = (group: IncomeGroup, label: string, detail: string, cents: number) => {
    if (cents > 0) lines.push({ group, label, detail, cents });
  };

  add("rooms", spaceNames[p.space], `${dayWords[dayKind(p.date)]} price${seasonWords[seasonOf(p.date)]}`, roomPrice(p.space, p.date));
  const extraHours = Math.max(0, p.hours - priceList.includedHours);
  add("rooms", "Extra hours", `${extraHours} after the first ${priceList.includedHours}`, extraHours * priceList.extraHour[p.space]);
  add("catering", menuNames[p.menu], `${p.guests} guests at ${dollar(priceList.menu[p.menu])}`, p.guests * priceList.menu[p.menu]);
  add("bar", barNames[p.bar], `${p.guests} guests, ${p.barHours} ${p.barHours === 1 ? "hour" : "hours"} at ${dollar(priceList.barPerHour[p.bar])}`, p.guests * p.barHours * priceList.barPerHour[p.bar]);
  if (p.layout !== "cocktail") add("rentals", chairNames[p.chairs], `${p.guests} at ${dollar(priceList.chair[p.chairs])}`, p.guests * priceList.chair[p.chairs]);
  if (p.layout === "seated" && p.linens) add("rentals", "Table linen", `${tablesFor(p)} tables at ${dollar(priceList.linenPerTable)}`, tablesFor(p) * priceList.linenPerTable);
  if (p.layout !== "theater" && p.danceFloor) add("rentals", "Dance floor", "Laid and removed", priceList.danceFloor);
  if (p.stage || p.layout === "theater") add("rentals", "Stage", `For ${layoutNames[p.layout].toLowerCase()}`, priceList.stage);
  add("rentals", soundNames[p.sound], "With a technician at the start", priceList.sound[p.sound]);

  const chosen = lines.reduce((sum, line) => sum + line.cents, 0);
  const minimum = minimumSpend(p.space, p.date);
  add("rooms", "Up to the minimum spend", `The minimum for this day is ${dollar(minimum)}`, minimum - chosen);

  const fullPrice = Math.max(chosen, minimum);
  const discount = Math.round((fullPrice * discountPercent) / 100);
  if (discount > 0) lines.push({ group: "discount", label: "Discount", detail: `${discountPercent}% of the lines above`, cents: -discount });
  const subtotal = fullPrice - discount;
  const served = lines.filter((line) => line.group === "catering" || line.group === "bar").reduce((sum, line) => sum + line.cents, 0);
  const service = Math.round((served * priceList.serviceRate * (100 - discountPercent)) / 100);
  const tax = Math.round((subtotal + service) * priceList.taxRate);
  const total = subtotal + service + tax;
  return { priceVersion: priceList.version, lines, discountPercent, subtotal, service, tax, total, perGuest: p.guests > 0 ? Math.round(total / p.guests) : 0 };
}

const dollar = (cents: number) => `$${(cents / 100).toLocaleString("en-US")}`;
