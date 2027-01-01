import { monthOf } from "@/lib/dates";
import { holdForm } from "@/lib/forms";
import { placeHold } from "@/lib/server/customers";
import { startCheckout, stripeIsOn } from "@/lib/server/payments";
import { isDemo } from "@/lib/server/people";
import { problem, readBody, siteAddress, TOO_OFTEN } from "@/lib/server/requests";
import { store } from "@/lib/server/store";
import { isTooOften } from "@/lib/server/visit-limit";
import { lastMonth, now, today } from "@/lib/clock";

/** Keeps the date for the time it takes to pay, then sends the customer to the checkout. */
export async function POST(request: Request) {
  if (isTooOften(request)) return problem(TOO_OFTEN, 429);
  const body = await readBody(request, holdForm);
  if ("error" in body) return body.error;
  if (!isDemo() && !stripeIsOn()) return problem("Dates cannot be held online yet. Please write to us.", 503);
  const { package: chosen, contact } = body.data;
  if (chosen.date <= today() || monthOf(chosen.date) > lastMonth()) return problem("Please pick a date in the next twelve months.", 400);

  const hold = await placeHold({ package: chosen, contact, withDeposit: true });
  if (!hold) return problem("Someone has just taken this date. Please pick another one.", 409);
  try {
    return Response.json({ checkout: await startCheckout(hold, siteAddress(request)) }, { status: 201 });
  } catch (error) {
    // The customer cannot pay, so the date must not stay blocked.
    console.error("Checkout did not start", error);
    await store.releaseHold(hold.id, now());
    return problem("The payment page did not open. Nothing was charged. Please try again.", 502);
  }
}
