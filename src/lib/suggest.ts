import { fits, SPACE_IDS, startingPackage, type EventType, type Package, type SpaceId } from "./venue";

/** From the smallest room to the whole venue. */
export const roomsBySize: SpaceId[] = ["loft", "courtyard", "main-hall", "whole"];

/** The usual package for this kind of event, in the smallest room that fits it unless a room is named. */
export function suggestPackage(event: { type: EventType; date: string; guests: number; space?: SpaceId }): Package {
  const start = startingPackage[event.type];
  const wanted = event.space && SPACE_IDS.includes(event.space) ? [event.space] : roomsBySize;
  // Too many for this layout in any room: people stand instead.
  const layout = wanted.some((space) => fits(space, start.layout, event.guests)) ? start.layout : "cocktail";
  const space = wanted.find((id) => fits(id, layout, event.guests)) ?? "whole";
  return { ...start, layout, type: event.type, date: event.date, guests: event.guests, space };
}
