"use client";

import { useState } from "react";
import { guestsByRoom, spaceNames, type Package, type RoomId } from "@/lib/venue";
import { Segmented } from "./Field";
import { FloorPlan } from "./FloorPlan";

/** One plan for every room the package uses. The room with most guests comes first. */
export const planOf = ({ space, layout, guests, danceFloor, stage, bar }: Package) =>
  guestsByRoom(space, layout, guests)
    .filter((part) => part.guests > 0)
    .map((part) => ({ ...part, layout, danceFloor, stage, bar: bar !== "none" }));

/** The plan for a package. With the whole venue the guests sit in several rooms, one plan each. */
export function SpacePlan({ package: chosen, height }: { package: Package; height?: number }) {
  const parts = planOf(chosen);
  const [picked, setPicked] = useState<RoomId>("main-hall");
  const plan = parts.find((part) => part.room === picked) ?? parts[0];

  return (
    <div className="space-plan">
      {parts.length > 1 && (
        <Segmented label="Room" value={plan.room} onChange={setPicked} options={parts.map((part) => ({ value: part.room, label: `${spaceNames[part.room]}, ${part.guests}` }))} />
      )}
      <FloorPlan {...plan} height={height} />
    </div>
  );
}
