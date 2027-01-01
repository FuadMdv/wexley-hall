import { today } from "@/lib/clock";
import { dayKind, monthDay, monthOf, shortDay, weeksOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { CalendarEntry } from "@/lib/server/office";
import { ROOM_IDS, roomsIn, spaceNames, type RoomId, type SpaceId } from "@/lib/venue";

/** A day with at least one free room. */
export type FreeSpot = { date: string; rooms: RoomId[] };
export type CalendarProps = {
  month: string;
  entries: CalendarEntry[];
  onEntry: (entry: CalendarEntry) => void;
  onFree: (spot: FreeSpot) => void;
};
type GridProps = CalendarProps & { selected?: string };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const shortSpaces: Record<SpaceId, string> = { "main-hall": "Hall", loft: "Loft", courtyard: "Court", whole: "All" };

export function freeRooms(day: string, entries: CalendarEntry[]): RoomId[] {
  const taken = entries.filter((entry) => entry.date === day).flatMap((entry) => roomsIn(entry.space));
  return ROOM_IDS.filter((room) => !taken.includes(room));
}

/** Weeks run down and days run across. Thursday to Sunday are wider: that is where the work is. */
export function MonthGrid({ month, entries, ...rest }: GridProps) {
  return (
    <div className="month">
      {WEEKDAYS.map((day) => <b key={day}>{day}</b>)}
      {weeksOf(month).map((week) => {
        const isQuiet = !entries.some((entry) => week.includes(entry.date));
        return week.map((day) => (
          <Day key={day} day={day} isQuiet={isQuiet} isOutside={monthOf(day) !== month} entries={entries.filter((entry) => entry.date === day)} {...rest} />
        ));
      })}
    </div>
  );
}

type DayProps = Omit<GridProps, "month"> & { day: string; isOutside: boolean; /** Nothing in the whole week, so its row is low. */ isQuiet: boolean };

function Day({ day, isOutside, isQuiet, entries, selected, onEntry, onFree }: DayProps) {
  const rooms = day > today() ? freeRooms(day, entries) : [];
  // A free Saturday in the Main Hall is the most expensive empty day there is, so it is always named.
  const isWanted = rooms.includes("main-hall") && dayKind(day) === "saturday";
  return (
    <div className="day" data-past={day < today() || undefined} data-outside={isOutside || undefined} data-quiet={isQuiet || undefined}>
      <span className="day-number" data-today={day === today() || undefined}>{day === today() ? "Today" : day.endsWith("-01") ? monthDay(day) : Number(day.slice(8))}</span>
      {rooms.length > 0 && (
        <button className="free" data-wanted={isWanted || undefined} aria-pressed={day === selected} aria-label={`${roomList(rooms)} free on ${shortDay(day)}. Hold a room.`} onClick={() => onFree({ date: day, rooms })}>
          {isWanted ? "Hall free" : "Hold"}
        </button>
      )}
      {entries.map((entry) => (
        <button
          key={entry.id} className="entry" data-kind={entry.kind} aria-pressed={entry.id === selected} title={entryTitle(entry)}
          onClick={() => onEntry(entry)}
        >
          <b>{entry.shortName}</b>
          <span>{shortSpaces[entry.space]} <EntryFigure entry={entry} /></span>
        </button>
      ))}
    </div>
  );
}

const roomList = (rooms: RoomId[]) => rooms.map((room) => spaceNames[room]).join(", ");

function EntryFigure({ entry }: { entry: CalendarEntry }) {
  if (entry.kind === "hold") return <em>{entry.hoursLeft} h</em>;
  return entry.profit === undefined ? entry.guests : usd(entry.profit);
}

function entryTitle(entry: CalendarEntry) {
  const facts = [entry.name, `${spaceNames[entry.space]}, ${entry.guests} guests`];
  if (entry.kind === "hold") facts.push(`On hold, ${entry.hoursLeft} hours left`);
  if (entry.profit !== undefined) facts.push(`Profit ${usd(entry.profit)}`);
  return facts.join("\n");
}
