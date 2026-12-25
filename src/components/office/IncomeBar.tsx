import { marginOf, percent, usd } from "@/lib/money";
import type { EventProfit } from "@/lib/server/profit";
import { costLines } from "./eventLines";

/** What the event earned or lost, and whether that is known yet. */
export function ProfitFigure({ money: { profit, costsAreFinal } }: { money: EventProfit }) {
  const isLoss = profit < 0;
  return (
    <div className="income">
      <p>{isLoss ? "Loss" : "Profit"}, {costsAreFinal ? "final costs" : "planned costs"}</p>
      <strong className={isLoss ? "bad" : "good"}>{usd(profit)}</strong>
    </div>
  );
}

/** One event's income as one bar: gray parts are the costs, and the blue part stays. After a loss the costs fill it all. */
export function IncomeBar({ money }: { money: EventProfit }) {
  const { profit, costs, totalIncome } = money;
  const isLoss = profit < 0;
  return (
    <div className="income">
      <div className="income-bar" aria-hidden="true">
        {costLines(costs).map(({ key, cents }) => <i key={key} data-part={key} style={{ flexGrow: cents }} />)}
        {!isLoss && <i data-part="profit" style={{ flexGrow: profit }} />}
      </div>
      <p>{isLoss ? `Costs were ${percent(-marginOf(money))} more than` : `${percent(marginOf(money))} stays of`} {usd(totalIncome)} income</p>
    </div>
  );
}
