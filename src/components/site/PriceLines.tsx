import { usd } from "@/lib/money";
import type { Quote } from "@/lib/pricing";

/** The price line by line. The bar shows how much of the total a line takes. */
export function PriceLines({ quote }: { quote: Quote }) {
  const lines = [
    ...quote.lines,
    ...(quote.service > 0 ? [{ label: "Service", detail: "20% of food and drinks", cents: quote.service }] : []),
    { label: "Sales tax", detail: "9.25%", cents: quote.tax },
  ];
  return (
    <dl className="price-lines">
      {lines.map(({ label, detail, cents }) => (
        <div key={label}>
          <dt>{label}<small>{detail}</small></dt>
          <dd><span className="price-bar" aria-hidden="true"><i style={{ width: `${(cents / quote.total) * 100}%` }} /></span>{usd(cents)}</dd>
        </div>
      ))}
      <div className="sum"><dt>Total</dt><dd>{usd(quote.total)}</dd></div>
    </dl>
  );
}
