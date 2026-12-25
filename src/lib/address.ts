import { z } from "zod";
import { TODAY } from "./clock";
import { suggestPackage } from "./suggest";
import { EVENT_TYPES, MAX_GUESTS, MIN_GUESTS, packageSchema, SPACE_IDS, type Package } from "./venue";

export type Search = Record<string, string | string[] | undefined>;

const event = z.object({
  type: z.enum(EVENT_TYPES).catch("wedding"),
  date: z.iso.date().refine((day) => day > TODAY).catch("2026-06-13"),
  guests: z.coerce.number().int().min(MIN_GUESTS).max(MAX_GUESTS).catch(120),
  space: z.enum(SPACE_IDS).optional().catch(undefined),
});

/** The full package from the address, or a usual one built from whatever the address says. A mistyped link still opens. */
export function packageFrom(search: Search): Package {
  const full = packageSchema.safeParse(search);
  if (full.success && full.data.date > TODAY) return full.data;
  const basics = event.parse(search);
  return packageSchema.catch(() => suggestPackage({ ...basics, space: undefined })).parse(suggestPackage(basics));
}
