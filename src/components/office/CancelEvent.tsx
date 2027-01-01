"use client";

import { CalendarX2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { usdExact } from "@/lib/money";
import { send } from "@/lib/request";
import type { EventDetail } from "@/lib/server/office";
import { Field } from "../Field";
import { useAction } from "./useAction";

/** What we keep and what we still have to pay when an event is called off. The rooms are free again at once. */
export function CancelEvent({ event, onCancelled }: { event: EventDetail; onCancelled: (event: EventDetail) => void }) {
  const { isBusy, error, run } = useAction();
  const [fee, setFee] = useState(event.depositPaid / 100);
  const back = event.depositPaid - Math.round(fee * 100);

  function cancel(submit: FormEvent<HTMLFormElement>) {
    submit.preventDefault();
    const form = new FormData(submit.currentTarget);
    const cents = (name: string) => Math.round(Number(form.get(name)) * 100);
    void run(async () => onCancelled(await send<EventDetail>(`/api/office/events/${event.id}/cancel`, "POST", { feeKept: cents("feeKept"), food: cents("food"), hired: cents("hired") })));
  }

  return (
    <details>
      <summary>Cancel this event</summary>
      <form className="form" onSubmit={cancel}>
        <Field label="Fee we keep, $">
          <input className="input" name="feeKept" type="number" min={0} max={event.quote.total / 100} step={0.01} required value={Number.isNaN(fee) ? "" : fee} onChange={({ target }) => setFee(target.valueAsNumber)} />
        </Field>
        <div className="form-pair">
          <Field label="Food already bought, $"><input className="input" name="food" type="number" min={0} step={0.01} required defaultValue={0} /></Field>
          <Field label="Hired items to pay, $"><input className="input" name="hired" type="number" min={0} step={0.01} required defaultValue={0} /></Field>
        </div>
        {!Number.isNaN(back) && <p className="quiet">{settlement(event.depositPaid, back)}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn" disabled={isBusy}><CalendarX2 /> Cancel and free the room</button>
      </form>
    </details>
  );
}

function settlement(depositPaid: number, back: number) {
  if (back > 0) return `The customer paid ${usdExact(depositPaid)}. Send back ${usdExact(back)}.`;
  if (back < 0) return `The customer paid ${usdExact(depositPaid)} and owes another ${usdExact(-back)}.`;
  return depositPaid ? "The deposit covers the fee. Nothing to send back." : "The customer has paid nothing, and owes nothing.";
}
