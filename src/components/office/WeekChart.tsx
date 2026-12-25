"use client";

import { useState, type KeyboardEvent } from "react";
import { addDays, monthDay, shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { EventProfit } from "@/lib/server/profit";
import { byWeek, stackWeek } from "@/lib/weeks";
import { useWidth } from "../useWidth";

type WeekChartProps = { events: EventProfit[]; isLit: (event: EventProfit) => boolean; selected: string; onSelect: (id: string) => void };

const HEIGHT = 230;
const MONTHS_HEIGHT = 30;
/** Room for the scale on the left, and for half of its first number at the top. */
const SCALE_WIDTH = 50;
const TOP = 8;
/** Between two events of the same week. */
const GAP = 2;
const STEPS = [2_000, 5_000, 10_000, 20_000, 50_000].map((dollars) => dollars * 100);

/** The events of each week on top of each other, as tall as their profit. Losses go below the line. */
export function WeekChart({ events, isLit, selected, onSelect }: WeekChartProps) {
  const [box, width] = useWidth<HTMLDivElement>(1090);
  const [hovered, setHovered] = useState<string | null>(null);

  const weeks = byWeek(events);
  const stacks = weeks.map((week) => stackWeek(week.events));
  const highest = Math.max(0, ...stacks.flat().map(({ to }) => to));
  const lowest = Math.min(0, ...stacks.flat().map(({ to }) => to));
  const step = STEPS.find((size) => highest / size <= 5) ?? STEPS[STEPS.length - 1];
  const top = Math.ceil(highest / step) * step;
  const y = (cents: number) => TOP + ((top - cents) / top) * HEIGHT;
  const bottom = y(lowest);

  // The box has no width yet when it is drawn for the first time on a phone.
  const slot = Math.max(1, (width - SCALE_WIDTH) / weeks.length);
  const columnWidth = Math.min(38, slot * 0.72);
  const columns = stacks.flatMap((stack, week) => stack.map(({ item, from, to }) => {
    const height = Math.max(3, Math.abs(y(from) - y(to)) - GAP);
    return { event: item, x: SCALE_WIDTH + slot * week + (slot - columnWidth) / 2, top: item.profit < 0 ? y(from) + GAP : y(to), height };
  }));
  const pointed = columns.find(({ event }) => event.id === hovered);

  /** One tab stop for the chart, and the arrows go from event to event. */
  function walk(key: KeyboardEvent<SVGGElement>, index: number) {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[key.key];
    if (move === undefined || !columns[index + move]) return;
    key.preventDefault();
    onSelect(columns[index + move].event.id);
    (key.currentTarget.parentElement?.children[index + move] as SVGGElement | undefined)?.focus();
  }

  return (
    <div className="week-chart" ref={box} onMouseLeave={() => setHovered(null)}>
      <svg width={width} height={bottom + MONTHS_HEIGHT} role="group" aria-label="Profit of each event, by week">
        {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((cents) => (
          <g key={cents}>
            <line x1={SCALE_WIDTH} x2={width} y1={y(cents)} y2={y(cents)} />
            <text x={0} y={y(cents) + 5}>{cents ? `$${cents / 100_000}k` : "$0"}</text>
          </g>
        ))}
        {weeks.map(({ monday }, week) => isNewMonth(weeks, week) && <text key={monday} x={SCALE_WIDTH + slot * week} y={bottom + 22}>{monthDay(addDays(monday, 6)).slice(0, 3)}</text>)}
        <g>
          {columns.map(({ event, x, top: from, height }, index) => (
            <g
              key={event.id} className="column" role="button" tabIndex={event.id === selected ? 0 : -1} data-loss={event.profit < 0 || undefined} data-dim={!isLit(event) || undefined}
              aria-pressed={event.id === selected} aria-label={`${event.name}, ${shortDay(event.date)}, ${usd(event.profit)}`}
              onClick={() => onSelect(event.id)} onKeyDown={(key) => walk(key, index)} onMouseEnter={() => setHovered(event.id)}
            >
              <rect x={x} y={from} width={columnWidth} height={height} rx={Math.min(4, height / 2)} />
            </g>
          ))}
        </g>
      </svg>
      {pointed && <EventTip event={pointed.event} edges={[pointed.x, pointed.x + columnWidth]} width={width} top={Math.min(pointed.top, y(0) - 90)} />}
    </div>
  );
}

/** The week where a month has its first Sunday carries the name of the month. */
const isNewMonth = (weeks: { monday: string }[], index: number) =>
  index === 0 || addDays(weeks[index].monday, 6).slice(0, 7) !== addDays(weeks[index - 1].monday, 6).slice(0, 7);

/** The name and the profit of the event under the pointer. `edges` are the sides of its column. */
function EventTip({ event, edges, top, width }: { event: EventProfit; edges: [left: number, right: number]; top: number; width: number }) {
  const isLeft = edges[0] > width / 2;
  return (
    <div className="event-tip" data-left={isLeft || undefined} style={{ left: isLeft ? edges[0] - 8 : edges[1] + 8, top }}>
      <b>{event.name}</b>
      <span>{shortDay(event.date)}</span>
      <strong>{usd(event.profit)}</strong>
    </div>
  );
}
