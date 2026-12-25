import { usd } from "@/lib/money";
import type { Quote } from "@/lib/pricing";

/** The price of an event, line by line. */
export function QuoteLedger({ quote }: { quote: Quote }) {
  return (
    <dl className="ledger">
      {quote.lines.map((line) => (
        <div key={line.label}><dt>{line.label}</dt><dd>{usd(line.cents)}</dd></div>
      ))}
      <div><dt>Service</dt><dd>{usd(quote.service)}</dd></div>
      <div><dt>Sales tax</dt><dd>{usd(quote.tax)}</dd></div>
      <div className="sum"><dt>Total</dt><dd>{usd(quote.total)}</dd></div>
    </dl>
  );
}
