"use client";

import { ArrowRight, ChevronLeft, ChevronRight, CircleCheck, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { OpenQuote } from "@/lib/server/home";
import { QuoteDecision } from "./QuoteDecision";

/** The quotes that wait for a decision, one at a time. */
export function QuoteDesk({ quotes, isOwner }: { quotes: OpenQuote[]; isOwner: boolean }) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState("");
  const place = Math.min(index, quotes.length - 1);
  const open = quotes[place];

  return (
    <section className="card quote-desk">
      <header className="card-head">
        <h2><ReceiptText />{open ? "Quote to send" : "No quotes are waiting"}</h2>
        {quotes.length > 1 && (
          <div className="pager">
            <button className="btn btn-icon" aria-label="Previous quote" disabled={place === 0} onClick={() => setIndex(place - 1)}><ChevronLeft /></button>
            <button className="btn btn-icon" aria-label="Next quote" disabled={place === quotes.length - 1} onClick={() => setIndex(place + 1)}><ChevronRight /></button>
          </div>
        )}
      </header>
      {done && <p className="quote-done" role="status"><CircleCheck />{done}</p>}
      {open ? (
        <QuoteDecision key={`${open.lead.id}-${open.lead.quote.total}-${open.drafted.approval}`} open={open} isOwner={isOwner} onDone={setDone} />
      ) : (
        <div className="quote-empty">
          <Link className="btn" href="/office/leads">All leads <ArrowRight /></Link>
        </div>
      )}
    </section>
  );
}
