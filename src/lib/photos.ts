import type { EventType, SpaceId } from "./venue";

/** Unsplash photographs, linked and not stored. The photographers are credited in the footer. */
export const photos = {
  hallDinner: { src: "photo-1723832348105-2e69f948135a", alt: "Long tables set for dinner under string lights in a brick hall with tall windows", by: "Jennifer Kalenberg" },
  hallEmpty: { src: "photo-1680746217143-768e1e1d974c", alt: "The brick hall with a timber ceiling and wooden tables along both sides", by: "Steven Van Elk" },
  loft: { src: "photo-1652385251068-2cfa269bd078", alt: "A wooden table with flowers beside a brick wall and tall windows", by: "Gene Gallin" },
  courtyard: { src: "photo-1739520081275-f893dc11fbd6", alt: "A brick courtyard at dusk with garden tables and lamps on the wall", by: "Yanhao Fang" },
  candles: { src: "photo-1723832348140-a2d9eb1753b1", alt: "Tall candles and a table number on a table set for guests", by: "Jennifer Kalenberg" },
} as const;

export const spacePhotos: Record<SpaceId, (typeof photos)[keyof typeof photos]> = {
  "main-hall": photos.hallEmpty, loft: photos.loft, courtyard: photos.courtyard, whole: photos.hallDinner,
};

export const photographers = [...new Set(Object.values(photos).map((photo) => photo.by))];

/** What each type of event looks like. Only the office shows these. */
export const eventPhotos: Record<EventType, string> = {
  wedding: "photo-1677768061409-3d4fbd0250d1",
  "company-dinner": "photo-1651313948618-31644c7fec18",
  launch: "photo-1730134322176-862f1cf9bc9f",
  conference: "photo-1505845753232-f74a87b62db6",
  party: "photo-1604668915840-580c30026e5f",
};

/** Two weddings or parties in a row should not share one photo, so each day of the month has its own turn. */
const TURNS: Partial<Record<EventType, string[]>> = {
  wedding: [eventPhotos.wedding, photos.hallDinner.src, photos.loft.src, photos.candles.src],
  party: [photos.courtyard.src, eventPhotos.party],
};
export function photoOf(type: EventType, date: string) {
  const turns = TURNS[type] ?? [eventPhotos[type]];
  return turns[Number(date.slice(-2)) % turns.length];
}
