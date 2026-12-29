import type { Package, SpaceId } from "../venue";
import { tablesFor } from "../pricing";
import { addMinutes, minutesBetween, planShifts, staffCost, type Shift } from "./staffing";

/**
 * What an event costs the venue. This file is internal: nothing the public can reach may import it
 * (tests/privacy.test.ts checks that), and only people who see profit get its numbers.
 */

/** Food for one guest. The kitchen never orders fewer meals than `minimum`, and adds `wastePercent` on top. */
const menuCost: Record<Package["menu"], { cents: number; minimum: number; wastePercent: number }> = {
  none: { cents: 0, minimum: 0, wastePercent: 0 },
  canapes: { cents: 1350, minimum: 40, wastePercent: 8 },
  buffet: { cents: 1700, minimum: 50, wastePercent: 12 },
  family: { cents: 2300, minimum: 40, wastePercent: 8 },
  plated: { cents: 3400, minimum: 30, wastePercent: 4 },
};
/** Drinks per guest for each hour the bar is open. Unopened bottles go back, so there is no waste here. */
const drinksPerGuestHour = { none: 0, soft: 90, "beer-wine": 300, full: 420 };

const cleaning: Record<SpaceId, number> = { "main-hall": 65000, loft: 30000, courtyard: 25000, whole: 110000 };
const utilitiesPerHour: Record<SpaceId, number> = { "main-hall": 6000, loft: 2500, courtyard: 1500, whole: 9500 };
/** Floors, glasses and chairs wear out with every guest. */
const wearPerGuest = 300;
/** What the rental company charges us. */
const hiredCost = { crossback: 350, linen: 1500, danceFloor: 30000, stage: 28000, speakers: 9000, projector: 19000 };

/**
 * Lease, insurance and office salaries. They are due with or without this event, so they stay out of the contribution
 * and only the full profit carries them.
 */
const fixedPerHour: Record<SpaceId, number> = { "main-hall": 40000, loft: 13000, courtyard: 9000, whole: 64000 };
/** The hall is taken for two hours before the event and two after it. */
const TURNAROUND_HOURS = 4;

export type VenueCosts = { cleaning: number; utilities: number; wear: number; hired: number };
export type EventCosts = {
  staff: ReturnType<typeof staffCost>;
  catering: {
    food: number;
    drinks: number;
    total: number;
    /** How the planned food adds up. Missing once the real bill is in. */
    plan?: { mealsOrdered: number; served: number; belowMinimum: number; waste: number };
  };
  venue: VenueCosts & { total: number };
  fixed: { hallHours: number; hourly: number; total: number };
};

/** The same costs in four figures, for lists and charts. `venue` is without the fixed share. */
export type Costs = { staff: number; food: number; venue: number; fixed: number };
export const inFourFigures = ({ staff, catering, venue, fixed }: EventCosts): Costs =>
  ({ staff: staff.total, food: catering.total, venue: venue.total, fixed: fixed.total });

/** What the office enters after the event. Money comes from bills, hours from the time sheet. */
export type Actuals = {
  guests: number;
  endedAt: string;
  shifts: Shift[];
  food: number;
  drinks: number;
  venue: VenueCosts;
  /** Billed on top of the contract, such as an extra hour. Without service and tax. */
  extrasBilled: number;
};

function hiredItems(p: Package) {
  let cents = 0;
  if (p.chairs === "crossback" && p.layout !== "cocktail") cents += p.guests * hiredCost.crossback;
  if (p.linens && p.layout === "seated") cents += tablesFor(p) * hiredCost.linen;
  if (p.danceFloor && p.layout !== "theater") cents += hiredCost.danceFloor;
  if (p.stage || p.layout === "theater") cents += hiredCost.stage;
  if (p.sound !== "none") cents += hiredCost[p.sound];
  return cents;
}

export function planCatering(p: Pick<Package, "menu" | "bar" | "barHours" | "guests">): EventCosts["catering"] {
  const { cents, minimum, wastePercent } = menuCost[p.menu];
  const meals = Math.max(p.guests, minimum);
  const mealsOrdered = Math.ceil((meals * (100 + wastePercent)) / 100);
  const food = mealsOrdered * cents;
  const drinks = p.guests * p.barHours * drinksPerGuestHour[p.bar];
  return {
    food, drinks, total: food + drinks,
    plan: { mealsOrdered, served: p.guests * cents, belowMinimum: (meals - p.guests) * cents, waste: (mealsOrdered - meals) * cents },
  };
}

const withTotal = (venue: VenueCosts) => ({ ...venue, total: venue.cleaning + venue.utilities + venue.wear + venue.hired });

function hallShare(space: SpaceId, eventMinutes: number): EventCosts["fixed"] {
  const minutes = eventMinutes + TURNAROUND_HOURS * 60;
  return { hallHours: minutes / 60, hourly: fixedPerHour[space], total: Math.round((fixedPerHour[space] * minutes) / 60) };
}

function planVenue(p: Package): VenueCosts {
  return {
    cleaning: cleaning[p.space], utilities: utilitiesPerHour[p.space] * (p.hours + TURNAROUND_HOURS),
    wear: p.guests * wearPerGuest, hired: hiredItems(p),
  };
}

export function plannedCosts(p: Package, startsAt: string): EventCosts {
  return {
    staff: staffCost(planShifts(p, startsAt), startsAt, p.hours * 60),
    catering: planCatering(p),
    venue: withTotal(planVenue(p)),
    fixed: hallShare(p.space, p.hours * 60),
  };
}

export function finalCosts(p: Package, startsAt: string, actuals: Actuals): EventCosts {
  const eventMinutes = minutesBetween(startsAt, actuals.endedAt);
  return {
    staff: staffCost(actuals.shifts, startsAt, eventMinutes),
    catering: { food: actuals.food, drinks: actuals.drinks, total: actuals.food + actuals.drinks },
    venue: withTotal(actuals.venue),
    fixed: hallShare(p.space, eventMinutes),
  };
}

/** The plan as if it had come true: what the form for the real costs starts with. */
export function actualsFromPlan(p: Package, startsAt: string): Actuals {
  const { food, drinks } = planCatering(p);
  return {
    guests: p.guests, endedAt: addMinutes(startsAt, p.hours * 60), shifts: planShifts(p, startsAt),
    food, drinks, venue: planVenue(p), extrasBilled: 0,
  };
}
