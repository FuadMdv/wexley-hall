import { usdExact } from "@/lib/money";
import type { EventDetail } from "@/lib/server/office";
import { costLines, incomeLines } from "./eventLines";
import { IncomeBar, ProfitFigure } from "./IncomeBar";

/** Where one event's money goes, line by line and to the cent. */
export function EventMoney({ money }: { money: NonNullable<EventDetail["money"]> }) {
  const { income, costs, totalIncome, totalCosts, profit, staffPlan } = money;
  return (
    <>
      <ProfitFigure money={money} />
      <IncomeBar money={money} />
      <dl className="ledger">
        {incomeLines(income).map((line) => <div key={line.key}><dt>{line.label}</dt><dd>{usdExact(line.cents)}</dd></div>)}
        <div className="sum"><dt>Income</dt><dd>{usdExact(totalIncome)}</dd></div>
      </dl>
      <dl className="ledger">
        {costLines(costs).map((line) => (
          <div key={line.key}><dt><i className="key" data-part={line.key} />{line.label}</dt><dd>{usdExact(-line.cents)}</dd></div>
        ))}
        <div className="sum"><dt>Costs</dt><dd>{usdExact(-totalCosts)}</dd></div>
        <div className="sum"><dt>{profit < 0 ? "Loss" : "Profit"}</dt><dd>{usdExact(profit)}</dd></div>
      </dl>
      <p className="quiet">Sales tax is left out, because it goes to the state. So is the half of the service charge that goes to the event team.</p>
      <details>
        <summary>Planned staff</summary>
        <dl className="ledger">
          {staffPlan.map((line) => <div key={line.role}><dt>{line.role}</dt><dd>{line.people} for {line.hours} h</dd></div>)}
        </dl>
      </details>
    </>
  );
}
