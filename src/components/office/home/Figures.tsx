import { Gem, TrendingDown, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { usd } from "@/lib/money";
import type { ProfitReport } from "@/lib/server/office";
import { eventTypePlurals, type EventType } from "@/lib/venue";

/** What the finished events of the year earned, what earned the most, and what lost money. */
export function Figures({ report: { events, total, types } }: { report: ProfitReport }) {
  if (types.length === 0) return null;
  const best = types.reduce((top, type) => (type.profit > top.profit ? type : top));
  const losses = events.filter((event) => event.profit < 0);
  const lost = losses.reduce((sum, event) => sum + event.profit, 0);
  return (
    <div className="figures">
      <Figure icon={<Wallet />} label="Profit this year" value={usd(total.profit)}>{events.length} finished events</Figure>
      <Figure icon={<Gem />} label={`${eventTypePlurals[best.key as EventType]} earned`} value={usd(best.profit)}>{Math.round((best.profit / total.profit) * 100)}% of the profit</Figure>
      <Figure icon={<TrendingDown />} label="Lost money" value={usd(Math.abs(lost))} isLoss={lost < 0}>{losses.length === 0 ? "No event did" : losses.length === 1 ? losses[0].name : `${losses.length} events`}</Figure>
    </div>
  );
}

type FigureProps = { icon: ReactNode; label: string; value: string; isLoss?: boolean; children: ReactNode };

function Figure({ icon, label, value, isLoss, children }: FigureProps) {
  return (
    <section className="card figure" data-loss={isLoss || undefined}>
      <i>{icon}</i>
      <div><h2>{label}</h2><strong>{value}</strong><p>{children}</p></div>
    </section>
  );
}
