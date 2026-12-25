import { fullDay } from "./dates";
import { usd } from "./money";
import type { Quote } from "./pricing";
import { eventTypeNames, spaceNames, type Package } from "./venue";

type Contract = { customer: string; sender: string; package: Package; quote: Quote; depositPaid: boolean };

/** The email that goes with the contract. The office reads it, attaches the file and sends it from its own mail. */
export function contractEmail({ customer, sender, package: chosen, quote, depositPaid }: Contract) {
  const subject = `Your contract for ${fullDay(chosen.date)} at Wexley Hall`;
  const body = [
    `Hello ${customer.split(" ")[0]},`,
    `Your contract is attached. Here is what it covers:`,
    [
      `${eventTypeNames[chosen.type]} for ${chosen.guests} guests, ${fullDay(chosen.date)}`,
      `${spaceNames[chosen.space]}, ${chosen.hours} hours`,
      ...quote.lines.map((line) => `${line.label}: ${usd(line.cents)}`),
      `Service charge: ${usd(quote.service)}`,
      `Sales tax: ${usd(quote.tax)}`,
      `Total: ${usd(quote.total)}`,
    ].join("\n"),
    depositPaid ? "Your $500 deposit counts toward the total." : "",
    `Please sign it and send it back before the hold on your date ends. If anything should change, reply to this email.`,
    `${sender}\nWexley Hall`,
  ].filter(Boolean).join("\n\n");
  return { subject, body };
}
