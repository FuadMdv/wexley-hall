"use client";

import { useEffect, useRef, useState } from "react";
import { messageOf, send } from "@/lib/request";
import type { LeadRow, TriedQuote } from "@/lib/server/office";
import type { QuoteChange } from "./leadRequests";

/** Asks the server what another discount or guest count would do. Answers can come out of order, so only the last question counts. */
export function useQuoteTrial<Tried extends TriedQuote>(lead: Pick<LeadRow, "id" | "package">, drafted: Tried) {
  const [saved] = useState<QuoteChange>({ guests: lead.package.guests, discountPercent: drafted.quote.discountPercent });
  const [change, setChange] = useState(saved);
  const [answer, setAnswer] = useState({ to: saved, tried: drafted });
  const [problem, setProblem] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastAsked = useRef(saved);
  useEffect(() => () => clearTimeout(timer.current), []);

  function tryChange(part: Partial<QuoteChange>) {
    const next = { ...change, ...part };
    setChange(next);
    setProblem("");
    lastAsked.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const tried = await send<Tried>(`/api/office/leads/${lead.id}/what-if`, "POST", next);
        if (lastAsked.current === next) setAnswer({ to: next, tried });
      } catch (failure) {
        if (lastAsked.current === next) setProblem(messageOf(failure));
      }
    }, 60);
  }

  const isChanged = change.guests !== saved.guests || change.discountPercent !== saved.discountPercent;
  return { change, tried: answer.tried, isChanged, isSettled: answer.to === change, problem, tryChange };
}
