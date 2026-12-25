import { longDay } from "@/lib/dates";
import type { EventDetail } from "@/lib/server/office";
import { eventTypeNames, layoutNames, spaceNames } from "@/lib/venue";

export function EventFacts({ event: { package: chosen } }: { event: Pick<EventDetail, "package"> }) {
  return (
    <div className="facts">
      <p>{longDay(chosen.date)}, {spaceNames[chosen.space]}</p>
      <p>{eventTypeNames[chosen.type]}, {layoutNames[chosen.layout].toLowerCase()}, {chosen.guests} guests, {chosen.hours} hours</p>
    </div>
  );
}
