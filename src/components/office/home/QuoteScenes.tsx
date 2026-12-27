"use client";

import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import { useState } from "react";
import type { OpenQuote } from "@/lib/server/home";
import { QuoteScene } from "./QuoteScene";

/** The quotes that wait for a decision, one at a time. */
export function QuoteScenes({ quotes, isOwner }: { quotes: OpenQuote[]; isOwner: boolean }) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState("");
  const place = Math.min(index, quotes.length - 1);
  const open = quotes[place];

  return (
    <>
      {done && <p className="quote-done" role="status"><CircleCheck />{done}</p>}
      <QuoteScene key={`${open.lead.id}-${open.lead.quote.total}-${open.drafted.approval}`} open={open} isOwner={isOwner} onDone={setDone}>
        {quotes.length > 1 && (
          <div className="pager">
            <button aria-label="Previous quote" disabled={place === 0} onClick={() => setIndex(place - 1)}><ChevronLeft /></button>
            <span>{place + 1} of {quotes.length}</span>
            <button aria-label="Next quote" disabled={place === quotes.length - 1} onClick={() => setIndex(place + 1)}><ChevronRight /></button>
          </div>
        )}
      </QuoteScene>
    </>
  );
}
