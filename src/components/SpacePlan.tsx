"use client";

import { useState } from "react";
import { guestsByRoom, spaceNames, type Package, type RoomId } from "@/lib/venue";
import { Segmented } from "./Field";
import { FloorPlan } from "./FloorPlan";

/** The plan for a package. With the whole venue the guests sit in several rooms, one plan each. */
export function SpacePlan({ package: chosen }: { package: Package }) {
  const parts = guestsByRoom(chosen.space, chosen.layout, chosen.guests).filter((part) => part.guests > 0);
  const [picked, setPicked] = useState<RoomId>("main-hall");
  const { room, guests } = parts.find((part) => part.room === picked) ?? parts[0];
  const plan = { room, guests, layout: chosen.layout, danceFloor: chosen.danceFloor, stage: chosen.stage, bar: chosen.bar !== "none" };

  return (
    <div className="space-plan">
      {parts.length > 1 && (
        <Segmented label="Room" value={room} onChange={setPicked} options={parts.map((part) => ({ value: part.room, label: `${spaceNames[part.room]}, ${part.guests}` }))} />
      )}
      <FloorPlan {...plan} />
    </div>
  );
}
