import { roomStates, spaceState, type RoomState } from "../availability";
import { now, today } from "../clock";
import { addDays, monthOf, weekdayIndex, weeksOf } from "../dates";
import { minimumSpend, roomPrice } from "../pricing";
import { fits, SPACE_IDS, type Layout, type SpaceId } from "../venue";
import { takenPackages } from "./records";
import { store } from "./store";

/** What the public may know about a day: which rooms are free and what they cost. No names, no counts of events. */
export type SpaceOffer = { space: SpaceId; state: RoomState; fits: boolean; room: number; minimum: number };
export type DayOffer = { date: string; past: boolean; spaces: SpaceOffer[] };

export async function monthOffers(month: string, guests: number, layout: Layout): Promise<DayOffer[]> {
  const { bookings, holds } = await store.read();
  const taken = takenPackages(bookings);
  const days = weeksOf(month).flat().filter((day) => monthOf(day) === month);
  return days.map((date) => {
    const states = roomStates(date, taken, holds, now());
    return {
      date,
      past: date <= today(),
      spaces: SPACE_IDS.map((space) => ({
        space,
        state: spaceState(space, states),
        fits: fits(space, layout, guests),
        room: roomPrice(space, date),
        minimum: minimumSpend(space, date),
      })),
    };
  });
}

export const TOUR_TIMES = ["10:00 AM", "11:30 AM", "2:00 PM", "4:30 PM"];

/** Tours are given on the next ten weekdays, except when the Main Hall is busy that day. */
export async function tourDays(): Promise<{ date: string; times: string[] }[]> {
  const { bookings, leads } = await store.read();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i + 1)).filter((day) => weekdayIndex(day) < 5);
  return days.map((date) => {
    const busy = takenPackages(bookings).some((p) => p.date === date && ["main-hall", "whole"].includes(p.space));
    const taken = leads.filter((lead) => lead.tour?.date === date).map((lead) => lead.tour!.time);
    return { date, times: busy ? [] : TOUR_TIMES.filter((time) => !taken.includes(time)) };
  });
}
