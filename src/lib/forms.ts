import { z } from "zod";
import { MAX_DISCOUNT_PERCENT } from "./pricing";
import { EVENT_TYPES, packageSchema, SPACE_IDS, MIN_GUESTS, MAX_GUESTS } from "./venue";

/** What the forms send. Used by the routes, and by the pages for their types. */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  email: z.email("Please enter a valid email."),
  company: z.string().trim().max(80).optional(),
});

export const holdForm = z.object({ package: packageSchema, contact: contactSchema });

const event = {
  type: z.enum(EVENT_TYPES),
  date: z.iso.date("Please pick a date."),
  guests: z.coerce.number("Please enter the number of guests.").int().min(MIN_GUESTS, `We host events from ${MIN_GUESTS} guests.`).max(MAX_GUESTS, `The most we can host is ${MAX_GUESTS} guests.`),
};

export const tourForm = z.object({
  contact: contactSchema,
  ...event,
  tourDate: z.iso.date("Please pick a day for the tour."),
  tourTime: z.string().min(1, "Please pick a time."),
  note: z.string().trim().max(500).default(""),
});

export const officeHoldForm = z.union([
  z.object({ leadId: z.string() }),
  z.object({ contact: contactSchema, ...event, space: z.enum(SPACE_IDS) }),
]);

export const holdAction = z.object({ action: z.enum(["release", "book", "refund"]) });

/** A new guest count or a discount for a quote. */
export const quoteChange = z
  .object({ guests: z.number().int().optional(), discountPercent: z.number().int().min(0).max(MAX_DISCOUNT_PERCENT, `The most we can take off is ${MAX_DISCOUNT_PERCENT}%.`).optional() })
  .refine((change) => change.guests !== undefined || change.discountPercent !== undefined, "Please give a guest count or a discount.");

export const approvalAction = z.union([
  z.object({ action: z.literal("ask") }),
  /** The total the owner had on the screen. If the quote has changed since, the answer does not count. */
  z.object({ action: z.enum(["approve", "refuse"]), total: z.number().int() }),
]);

export const marginFloorForm = z.object({ percent: z.number().int().min(0).max(60, "The floor can be 60% at most.") });

const cost = z.number("Please enter a number.").int().min(0, "A cost cannot be below zero.").max(100_000_00);
export const cancelForm = z.object({ feeKept: cost, food: cost, hired: cost });

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please enter a time such as 22:30.");

/** The longest shift or event the office can enter. A longer one is almost always a typing mistake. */
export const LONGEST_HOURS = 16;

export const actualsForm = z.object({
  guests: z.number().int().min(0).max(1000),
  endedAt: time,
  shifts: z.array(z.object({ role: z.enum(["captain", "server", "cook", "bartender"]), people: z.number().int().min(1).max(100), from: time, to: time })).max(40),
  food: cost,
  drinks: cost,
  venue: z.object({ cleaning: cost, utilities: cost, wear: cost, hired: cost }),
  extrasBilled: cost.default(0),
});
