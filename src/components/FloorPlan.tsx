"use client";

import { CHAIR_SIZE, floorPlan, HIGH_TABLE_RADIUS, SEAT_DISTANCE, TABLE_RADIUS, type Rect } from "@/lib/floorplan";
import { spaceNames, type Layout, type RoomId } from "@/lib/venue";
import { useWidth } from "./useWidth";

type FloorPlanProps = {
  room: RoomId; layout: Layout; guests: number; danceFloor: boolean; stage: boolean; bar: boolean;
  /** The most the drawing may take. Without it the room fills the width. */
  height?: number;
  /** Without words and measures, for a small picture. */
  bare?: boolean;
};

/** Room for the measure lines on the left and below. */
const MARGIN = 34;

export function FloorPlan(props: FloorPlanProps) {
  const [box, width] = useWidth<HTMLDivElement>(780);
  const plan = floorPlan(props);
  const { bare, height = Infinity } = props;
  const margin = bare ? 0 : MARGIN;
  const wall = bare ? 3 : 5;
  const scale = Math.max(0, Math.min((width - margin - wall * 2) / plan.width, (height - margin - wall * 2) / plan.depth));
  const roomWidth = plan.width * scale;
  const roomDepth = plan.depth * scale;
  /** A room that is limited by its height stands in the middle. */
  const left = (width - roomWidth - margin) / 2 + margin;
  const chair = CHAIR_SIZE * scale;

  /** A piece of furniture with its name; narrow pieces have the name turned along them. */
  const piece = (rect: Rect | undefined, name: string, turned: boolean) => {
    if (!rect) return null;
    /** On a small screen the name does not fit a thin piece and stands above it. */
    const isThin = turned && rect.width * scale < 18;
    const x = (rect.x + rect.width / 2) * scale;
    const y = (rect.y + rect.height / 2) * scale;
    const isTight = !turned && rect.width * scale < 90;
    return (
      <g className="plan-piece" data-name={name} data-thin={isThin || undefined}>
        <rect x={rect.x * scale} y={rect.y * scale} width={rect.width * scale} height={rect.height * scale} />
        {!bare && (
          <text x={x} y={isThin ? rect.y * scale - 7 : y + 5} textAnchor="middle" transform={turned && !isThin ? `rotate(-90 ${x} ${y})` : undefined}>
            {isTight ? name.split(" ").map((word, i) => <tspan key={word} x={x} y={y - 4 + i * 17}>{word}</tspan>) : name}
          </text>
        )}
      </g>
    );
  };

  return (
    <div className="plan" ref={box}>
      <svg height={roomDepth + margin + wall * 2} role="img" aria-label={`Floor plan of the ${spaceNames[props.room]} for ${props.guests} guests. ${planSummary(props)}`}>
        <g transform={`translate(${left} ${wall})`}>
          <rect className="plan-wall" x={-wall / 2} y={-wall / 2} width={roomWidth + wall} height={roomDepth + wall} />
          {/* Windows along the top wall and the double door in the bottom one. */}
          {[0.14, 0.32, 0.5, 0.68, 0.86].map((at) => (
            <line key={at} className="plan-opening" x1={(at - 0.05) * roomWidth} x2={(at + 0.05) * roomWidth} y1={-wall / 2} y2={-wall / 2} />
          ))}
          <line className="plan-opening" x1={roomWidth / 2 - 4 * scale} x2={roomWidth / 2 + 4 * scale} y1={roomDepth + wall / 2} y2={roomDepth + wall / 2} />

          {piece(plan.stage, "Stage", true)}
          {piece(plan.danceFloor, "Dance floor", false)}
          {piece(plan.bar, "Bar", true)}

          {plan.tables.map((table) => (
            <g key={`${table.x}-${table.y}`} className="plan-table" transform={`translate(${table.x * scale} ${table.y * scale})`}>
              {Array.from({ length: table.seats }, (_, i) => (
                <rect key={i} x={-chair / 2} y={-SEAT_DISTANCE * scale - chair / 2} width={chair} height={chair} rx={chair / 4} transform={`rotate(${(i * 360) / table.seats})`} />
              ))}
              <circle r={TABLE_RADIUS * scale} />
              {!bare && TABLE_RADIUS * scale > 14 && <text textAnchor="middle" y={5}>{table.seats}</text>}
            </g>
          ))}
          {plan.highTables.map((table) => (
            <circle key={`${table.x}-${table.y}`} className="plan-high-table" cx={table.x * scale} cy={table.y * scale} r={HIGH_TABLE_RADIUS * scale} />
          ))}
          {plan.chairs.map((seat, i) => (
            <rect key={i} className="plan-chair" x={seat.x * scale - chair / 2} y={seat.y * scale - chair / 2} width={chair} height={chair} rx={chair / 4} />
          ))}
        </g>

        {!bare && (
          <>
            <Measure length={roomWidth} feet={plan.width} transform={`translate(${left} ${roomDepth + wall + 18})`} />
            <Measure length={roomDepth} feet={plan.depth} transform={`translate(${left - 20} ${wall + roomDepth}) rotate(-90)`} />
          </>
        )}
      </svg>
    </div>
  );
}

/** A thin line with end marks and the length in feet in the middle. */
function Measure({ length, feet, transform }: { length: number; feet: number; transform: string }) {
  const middle = length / 2;
  return (
    <g className="plan-measure" transform={transform}>
      <path d={`M0 -4V4M0 0H${middle - 26}M${middle + 26} 0H${length}M${length} -4V4`} />
      <text x={middle} y={5} textAnchor="middle">{feet} ft</text>
    </g>
  );
}

/** What stands in the room, in words for a screen reader. */
function planSummary(props: FloorPlanProps) {
  const plan = floorPlan(props);
  if (props.layout === "seated") return `${plan.tables.length} round tables, 60 inches wide, up to 10 seats each`;
  if (props.layout === "cocktail") return `${plan.highTables.length} standing tables, one for every 12 guests`;
  return `${plan.chairs.length} chairs in rows, with an aisle in the middle`;
}
