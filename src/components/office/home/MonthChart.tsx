import { TODAY } from "@/lib/clock";
import { monthName, monthOf } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { MonthMoney } from "@/lib/months";
import type { EventProfit } from "@/lib/server/profit";

const HUNDRED_THOUSAND = 100_000_00;

type MonthChartProps = { months: MonthMoney<EventProfit>[]; chosen: number; onChoose: (index: number) => void };

/** The pale column is the income of a month, and the blue part of it is what the hall kept. */
export function MonthChart({ months, chosen, onChoose }: MonthChartProps) {
  const top = Math.ceil(Math.max(...months.map(({ income }) => income)) / HUNDRED_THOUSAND) * HUNDRED_THOUSAND;
  const marks = Array.from({ length: top / HUNDRED_THOUSAND + 1 }, (_, n) => top - n * HUNDRED_THOUSAND);
  const share = (cents: number) => `${(Math.max(0, cents) / top) * 100}%`;
  return (
    <div className="month-chart">
      <div className="month-marks" aria-hidden="true">{marks.map((mark) => <span key={mark}>{mark ? `$${mark / 100_000}k` : "$0"}</span>)}</div>
      <div className="month-columns">
        {months.map(({ month, income, profit }, index) => (
          <button
            key={month} aria-pressed={index === chosen} data-booked={month >= monthOf(TODAY) || undefined}
            aria-label={`${monthName(month)}: ${usd(income)} income, ${usd(profit)} profit`} onClick={() => onChoose(index)}
          >
            <span className="month-plot">
              <i style={{ height: share(income) }} />
              <i style={{ height: share(profit) }} />
              <span className="month-tip" data-left={index > months.length / 2 || undefined}><b>{monthName(month)}</b><span>Income <b>{usd(income)}</b></span><span>Profit <b>{usd(profit)}</b></span></span>
            </span>
            {monthName(month).slice(0, 3)}
          </button>
        ))}
      </div>
    </div>
  );
}
