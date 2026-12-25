import { describe, expect, it } from "vitest";
import { floorPlan, SEAT_DISTANCE, TABLE_CLEARANCE, type FloorPlan, type Rect } from "@/lib/floorplan";
import { capacity, ROOM_IDS } from "@/lib/venue";

const everything = { danceFloor: true, stage: true, bar: true };
const inside = (plan: FloorPlan, x: number, y: number, r: number) => x - r >= 0 && y - r >= 0 && x + r <= plan.width && y + r <= plan.depth;
const gap = (x: number, y: number, r: Rect) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.width), Math.max(r.y - y, 0, y - r.y - r.height));

describe.each(ROOM_IDS)("%s", (room) => {
  it("seats every guest up to the limit without tables touching anything", () => {
    for (let guests = 20; guests <= capacity[room].seated; guests++) {
      const plan = floorPlan({ room, layout: "seated", guests, ...everything });
      expect(plan.tables.reduce((sum, t) => sum + t.seats, 0)).toBe(guests);
      plan.tables.forEach((table, i) => {
        expect(table.seats).toBeLessThanOrEqual(10);
        expect(inside(plan, table.x, table.y, TABLE_CLEARANCE)).toBe(true);
        for (const item of [plan.bar!, plan.stage!, plan.danceFloor!]) expect(gap(table.x, table.y, item)).toBeGreaterThan(SEAT_DISTANCE);
        for (const other of plan.tables.slice(i + 1)) expect(Math.hypot(table.x - other.x, table.y - other.y)).toBeGreaterThanOrEqual(TABLE_CLEARANCE * 2 - 0.01);
      });
    }
  });

  it("leaves standing tables where they are when guests are added", () => {
    const spots = (guests: number) => floorPlan({ room, layout: "seated", guests, ...everything }).tables.map(({ x, y }) => ({ x, y }));
    const few = spots(40);
    expect(spots(80).slice(0, few.length)).toEqual(few);
  });

  it("fits the high tables and the theater rows at the limit", () => {
    const cocktail = floorPlan({ room, layout: "cocktail", guests: capacity[room].cocktail, ...everything });
    expect(cocktail.highTables).toHaveLength(Math.ceil(capacity[room].cocktail / 12));
    const theater = floorPlan({ room, layout: "theater", guests: capacity[room].theater, ...everything });
    expect(theater.chairs).toHaveLength(capacity[room].theater);
    for (const chair of theater.chairs) {
      expect(inside(theater, chair.x, chair.y, 1)).toBe(true);
      expect(gap(chair.x, chair.y, theater.bar!)).toBeGreaterThan(3);
    }
  });
});
