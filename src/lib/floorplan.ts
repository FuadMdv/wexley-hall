import { TABLE_SEATS } from "./pricing";
import { roomSizes, type Layout, type RoomId } from "./venue";

/** All sizes are feet, measured from the top left corner of the room. */
export type Rect = { x: number; y: number; width: number; height: number };
export type RoundTable = { x: number; y: number; seats: number };
export type Point = { x: number; y: number };
export type FloorPlan = {
  width: number;
  depth: number;
  tables: RoundTable[];
  highTables: Point[];
  chairs: Point[];
  bar?: Rect;
  stage?: Rect;
  danceFloor?: Rect;
};

export const TABLE_RADIUS = 2.5;       // a 60 inch round
export const SEAT_DISTANCE = 3.4;      // from the table's middle to the middle of a chair
export const CHAIR_SIZE = 1.5;
export const TABLE_CLEARANCE = 4.6;    // table, chairs and room to pull a chair out
export const HIGH_TABLE_RADIUS = 1.25;
const GUESTS_PER_HIGH_TABLE = 12;

const furniture: Record<RoomId, { stage: Rect; danceFloor: Rect; bar: Rect }> = {
  "main-hall": {
    stage: { x: 2, y: 16, width: 12, height: 24 },
    danceFloor: { x: 39, y: 17, width: 22, height: 22 },
    bar: { x: 94, y: 17, width: 4, height: 22 },
  },
  loft: {
    stage: { x: 1, y: 11, width: 8, height: 12 },
    danceFloor: { x: 22, y: 11, width: 12, height: 12 },
    bar: { x: 52, y: 11, width: 3, height: 12 },
  },
  courtyard: {
    stage: { x: 1, y: 14, width: 10, height: 16 },
    danceFloor: { x: 24, y: 14, width: 16, height: 16 },
    bar: { x: 60, y: 14, width: 3, height: 16 },
  },
};

const touches = (point: Point, radius: number, rect: Rect) => {
  const dx = point.x - Math.max(rect.x, Math.min(point.x, rect.x + rect.width));
  const dy = point.y - Math.max(rect.y, Math.min(point.y, rect.y + rect.height));
  return Math.hypot(dx, dy) < radius;
};

/**
 * Places where a table can stand, nearest to the middle first. The list depends only on the room and
 * the furniture, never on the guest count, so adding guests adds tables and moves none of them.
 */
function places(room: RoomId, clearance: number, blocked: Rect[]): Point[] {
  const { width, depth } = roomSizes[room];
  const columns = Math.floor((width - 2) / (clearance * 2));
  const rows = Math.floor((depth - 2) / (clearance * 2));
  const middle = { x: width / 2, y: depth / 2 };
  const all: Point[] = [];
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      const point = { x: ((column + 0.5) * width) / columns, y: ((row + 0.5) * depth) / rows };
      if (!blocked.some((rect) => touches(point, clearance, rect))) all.push(point);
    }
  }
  const distance = (p: Point) => Math.hypot(p.x - middle.x, (p.y - middle.y) * 1.4);
  return all.sort((a, b) => distance(a) - distance(b) || a.y - b.y || a.x - b.x);
}

/** Rows of chairs facing the stage, with an aisle through the middle. */
function theaterChairs(room: RoomId, guests: number, stage: Rect): Point[] {
  const { depth } = roomSizes[room];
  const aisle = 5;
  const edge = 4;
  const seat = 1.9;
  const row = 3.2;
  const perSide = Math.floor((depth / 2 - edge - aisle / 2) / seat);
  return Array.from({ length: guests }, (_, i) => {
    const inRow = i % (perSide * 2);
    const step = Math.floor(inRow / 2);
    const side = inRow % 2 === 0 ? -1 : 1;
    return {
      x: stage.x + stage.width + 6 + Math.floor(i / (perSide * 2)) * row,
      y: depth / 2 + side * (aisle / 2 + seat * (step + 0.5)),
    };
  });
}

type PlanOptions = { room: RoomId; layout: Layout; guests: number; danceFloor: boolean; stage: boolean; bar: boolean };

export function floorPlan({ room, layout, guests, danceFloor, stage, bar }: PlanOptions): FloorPlan {
  const { width, depth } = roomSizes[room];
  const items = furniture[room];
  const plan: FloorPlan = { width, depth, tables: [], highTables: [], chairs: [] };
  if (bar) plan.bar = items.bar;
  if (stage || layout === "theater") plan.stage = items.stage;
  if (danceFloor && layout !== "theater") plan.danceFloor = items.danceFloor;
  const blocked = [plan.bar, plan.stage, plan.danceFloor].filter((rect) => rect !== undefined);

  if (layout === "theater") plan.chairs = theaterChairs(room, guests, items.stage);
  if (layout === "cocktail") plan.highTables = places(room, 3.8, blocked).slice(0, Math.ceil(guests / GUESTS_PER_HIGH_TABLE));
  if (layout === "seated") {
    const count = Math.ceil(guests / TABLE_SEATS);
    // Guests are spread evenly, so nobody ends up alone at the last table.
    plan.tables = places(room, TABLE_CLEARANCE, blocked)
      .slice(0, count)
      .map((point, i) => ({ ...point, seats: Math.floor(guests / count) + (i < guests % count ? 1 : 0) }));
  }
  return plan;
}
