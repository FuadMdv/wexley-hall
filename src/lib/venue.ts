import { z } from "zod";

/** A room can hold one event a day. "whole" is all three rooms at once. */
export const ROOM_IDS = ["main-hall", "loft", "courtyard"] as const;
export const SPACE_IDS = [...ROOM_IDS, "whole"] as const;
export type RoomId = (typeof ROOM_IDS)[number];
export type SpaceId = (typeof SPACE_IDS)[number];

export const LAYOUTS = ["seated", "cocktail", "theater"] as const;
export type Layout = (typeof LAYOUTS)[number];
export const layoutNames: Record<Layout, string> = { seated: "Seated dinner", cocktail: "Cocktail", theater: "Theater" };

export const EVENT_TYPES = ["wedding", "company-dinner", "launch", "conference", "party"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const eventTypeNames: Record<EventType, string> = {
  wedding: "Wedding", "company-dinner": "Company dinner", launch: "Product launch", conference: "Conference", party: "Private party",
};
/** Short names for a chart or a sentence about many events. */
export const eventTypePlurals: Record<EventType, string> = {
  wedding: "Weddings", "company-dinner": "Dinners", launch: "Launches", conference: "Conferences", party: "Parties",
};

export const spaceNames: Record<SpaceId, string> = {
  "main-hall": "Main Hall", loft: "Loft", courtyard: "Courtyard", whole: "Whole venue",
};

/** Inside size of each room in feet. The floor plan is drawn from these. */
export const roomSizes: Record<RoomId, { width: number; depth: number }> = {
  "main-hall": { width: 100, depth: 56 },
  loft: { width: 56, depth: 34 },
  courtyard: { width: 64, depth: 44 },
};

/** Most guests allowed in each space by layout. */
export const capacity: Record<SpaceId, Record<Layout, number>> = {
  "main-hall": { seated: 220, cocktail: 350, theater: 280 },
  loft: { seated: 80, cocktail: 120, theater: 100 },
  courtyard: { seated: 90, cocktail: 150, theater: 120 },
  whole: { seated: 300, cocktail: 500, theater: 280 },
};

export const MIN_GUESTS = 20;
export const MAX_GUESTS = capacity.whole.cocktail;

export const roomsIn = (space: SpaceId): readonly RoomId[] => (space === "whole" ? ROOM_IDS : [space]);
export const fits = (space: SpaceId, layout: Layout, guests: number) => guests <= capacity[space][layout];

/** With the whole venue, guests fill the Main Hall first, then the Loft, then the Courtyard. */
export function guestsByRoom(space: SpaceId, layout: Layout, guests: number) {
  let left = guests;
  return roomsIn(space).map((room) => {
    const seated = Math.min(left, capacity[room][layout]);
    left -= seated;
    return { room, guests: seated };
  });
}

export const MENU_IDS = ["none", "canapes", "buffet", "family", "plated"] as const;
export const BAR_IDS = ["none", "soft", "beer-wine", "full"] as const;
export const SOUND_IDS = ["none", "speakers", "projector"] as const;
export const CHAIR_IDS = ["standard", "crossback"] as const;
export const menuNames: Record<(typeof MENU_IDS)[number], string> = {
  none: "No food", canapes: "Canapés", buffet: "Buffet", family: "Family style", plated: "Plated, three courses",
};
export const barNames: Record<(typeof BAR_IDS)[number], string> = {
  none: "No bar", soft: "Soft drinks", "beer-wine": "Beer and wine", full: "Full bar",
};
export const soundNames: Record<(typeof SOUND_IDS)[number], string> = {
  none: "None", speakers: "Speakers and microphones", projector: "Speakers, projector and screen",
};
export const chairNames: Record<(typeof CHAIR_IDS)[number], string> = { standard: "House chairs", crossback: "Crossback chairs" };

export const MIN_HOURS = 4;
export const MAX_HOURS = 10;
export const MAX_BAR_HOURS = 6;

const day = z.iso.date();

/** What a customer puts together. Prices are never part of it: the server works them out again. */
export const packageSchema = z
  .object({
    type: z.enum(EVENT_TYPES),
    date: day,
    space: z.enum(SPACE_IDS),
    layout: z.enum(LAYOUTS),
    guests: z.coerce.number().int().min(MIN_GUESTS).max(MAX_GUESTS),
    hours: z.coerce.number().int().min(MIN_HOURS).max(MAX_HOURS),
    menu: z.enum(MENU_IDS),
    bar: z.enum(BAR_IDS),
    barHours: z.coerce.number().int().min(1).max(MAX_BAR_HOURS),
    chairs: z.enum(CHAIR_IDS),
    linens: z.stringbool().or(z.boolean()),
    danceFloor: z.stringbool().or(z.boolean()),
    stage: z.stringbool().or(z.boolean()),
    sound: z.enum(SOUND_IDS),
  })
  .refine((p) => fits(p.space, p.layout, p.guests), { message: "This room is too small for that many guests.", path: ["guests"] })
  .refine((p) => p.barHours <= p.hours, { message: "The bar cannot be open longer than the event.", path: ["barHours"] });
export type Package = z.infer<typeof packageSchema>;

type Extras = Pick<Package, "layout" | "hours" | "menu" | "bar" | "barHours" | "chairs" | "linens" | "danceFloor" | "stage" | "sound">;

/** A sensible start for each kind of event. The customer changes it from here. */
export const startingPackage: Record<EventType, Extras> = {
  wedding: { layout: "seated", hours: 6, menu: "plated", bar: "full", barHours: 5, chairs: "crossback", linens: true, danceFloor: true, stage: false, sound: "speakers" },
  "company-dinner": { layout: "seated", hours: 5, menu: "family", bar: "beer-wine", barHours: 3, chairs: "standard", linens: true, danceFloor: false, stage: false, sound: "speakers" },
  launch: { layout: "cocktail", hours: 4, menu: "canapes", bar: "beer-wine", barHours: 3, chairs: "standard", linens: false, danceFloor: false, stage: true, sound: "projector" },
  conference: { layout: "theater", hours: 8, menu: "buffet", bar: "soft", barHours: 6, chairs: "standard", linens: false, danceFloor: false, stage: true, sound: "projector" },
  party: { layout: "seated", hours: 5, menu: "buffet", bar: "beer-wine", barHours: 4, chairs: "standard", linens: true, danceFloor: true, stage: false, sound: "speakers" },
};

/** The package travels between the public pages in the address, so a link can be shared or reopened. */
export const packageQuery = (p: Package) => new URLSearchParams(Object.entries(p).map(([key, value]) => [key, String(value)])).toString();
