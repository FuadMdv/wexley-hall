import type { Hold } from "./holds";
import { isBlocking } from "./holds";
import { ROOM_IDS, roomsIn, type RoomId, type SpaceId } from "./venue";

export type RoomState = "free" | "held" | "booked";
type Taking = { date: string; space: SpaceId };

/** The state of each room on one day. A booking wins over a hold; a hold counts only until it runs out. */
export function roomStates(day: string, bookings: Taking[], holds: Hold[], now: Date): Record<RoomId, RoomState> {
  const taken = (list: Taking[], room: RoomId) => list.some((item) => item.date === day && roomsIn(item.space).includes(room));
  const blocking = holds.filter((hold) => isBlocking(hold, now)).map((hold) => hold.package);
  return Object.fromEntries(
    ROOM_IDS.map((room) => [room, taken(bookings, room) ? "booked" : taken(blocking, room) ? "held" : "free"]),
  ) as Record<RoomId, RoomState>;
}

/** The whole venue is free only when every room is. */
export function spaceState(space: SpaceId, states: Record<RoomId, RoomState>): RoomState {
  const own = roomsIn(space).map((room) => states[room]);
  return own.includes("booked") ? "booked" : own.includes("held") ? "held" : "free";
}
