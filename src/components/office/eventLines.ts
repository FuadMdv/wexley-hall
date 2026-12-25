import type { Costs } from "@/lib/server/costs";
import type { Income } from "@/lib/server/ledger";

/** Every part of an event's account by name. Records, so a new part in the ledger cannot be forgotten here. */
const incomeNames: Record<keyof Income, string> = {
  rooms: "Rooms", catering: "Catering", bar: "Bar", rentals: "Rentals", discount: "Discount",
  service: "Service charge, our half", extras: "Billed on top", cancellation: "Cancellation fee",
};
const costNames: Record<keyof Costs, string> = {
  staff: "Staff", food: "Food and drinks", venue: "Venue and hired items", fixed: "Share of lease and salaries",
};

const linesOf = <Key extends string>(names: Record<Key, string>, amounts: Record<Key, number>) =>
  (Object.keys(names) as Key[]).map((key) => ({ key, label: names[key], cents: amounts[key] })).filter((line) => line.cents !== 0);

export const incomeLines = (income: Income) => linesOf(incomeNames, income);
export const costLines = (costs: Costs) => linesOf(costNames, costs);
