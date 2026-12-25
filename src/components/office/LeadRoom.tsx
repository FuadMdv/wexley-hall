"use client";

import { Check, Clock, FileText, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { longDay, moment, shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { LeadDetail } from "@/lib/server/office";
import { capacity, MIN_GUESTS, spaceNames } from "@/lib/venue";
import { QuoteLedger } from "../QuoteLedger";
import { Slider } from "../Slider";
import { SpacePlan } from "../SpacePlan";
import { useMedia } from "../useMedia";
import { ContractDrawer } from "./ContractDrawer";
import { answerQuote, askOwner, changeQuote, holdForLead, setLeadStatus } from "./leadRequests";
import { QuoteOutcome } from "./QuoteOutcome";
import { DiscountSlider } from "./DiscountSlider";
import { useAction } from "./useAction";
import { useQuoteTrial } from "./useQuoteTrial";

/** One lead: its quote with what the venue keeps, the room it is for, and the next step. */
export function LeadRoom({ detail, sender, isOwner }: { detail: LeadDetail; sender: string; isOwner: boolean }) {
  const { lead, hold, drafted } = detail;
  const router = useRouter();
  const { isBusy, error, run } = useAction();
  const { change, tried, isChanged, isSettled, problem, tryChange } = useQuoteTrial(lead, drafted);
  const [isDrafting, setDrafting] = useState(false);
  const hasRoomBelow = useMedia("(min-width: 1281px) and (min-height: 860px)");

  const isOpen = lead.status !== "Booked" && lead.status !== "Lost";
  // A hold keeps the price it was made with.
  const isSettledPrice = !isOpen || Boolean(hold);
  const { quote } = tried;
  // The plan answers to the slider at once, and the price a moment later. Nothing is saved until the button is pressed.
  const chosen = { ...lead.package, guests: change.guests };

  const act = (request: () => Promise<unknown>) => run(async () => {
    await request();
    setDrafting(false);
    router.refresh();
  });

  return (
    <article>
      <header className="lead-head">
        <div>
          <h2>{lead.name}</h2>
          <p>{spaceNames[chosen.space]}, {longDay(chosen.date)}. {dateWords(detail)}</p>
        </div>
        <div className="actions">
          {isOpen && <button className="btn" disabled={isBusy} onClick={() => act(() => setLeadStatus(lead.id, "Lost"))}><X /> Lost</button>}
          {isChanged
            ? <button className="btn btn-primary" disabled={isBusy || !isSettled} onClick={() => act(() => changeQuote(lead.id, change))}><Check /> Save the quote</button>
            : <NextStep detail={detail} isOwner={isOwner} isBusy={isBusy} act={act} onDraft={() => setDrafting(true)} />}
        </div>
      </header>
      {(error || problem) && <p className="form-error" role="alert">{error || problem}</p>}

      <div className="lead-scene">
        <div className="lead-quote">
          <div className="quote-price">
            <span>Quote{quote.discountPercent > 0 && `, ${quote.discountPercent}% off the price list`}</span>
            <strong>{usd(quote.total)}</strong>
          </div>
          {!isSettledPrice && (
            <>
              <Slider label="Guests" shown={String(change.guests)} value={change.guests} min={MIN_GUESTS} max={capacity[chosen.space][chosen.layout]} isDisabled={isBusy} onChange={(guests) => tryChange({ guests })} />
              <DiscountSlider value={change.discountPercent} isDisabled={isBusy} onChange={(discountPercent) => tryChange({ discountPercent })} />
            </>
          )}
          {/* Without the figures there is room for the contact here. */}
          {tried.money ? <QuoteOutcome money={tried.money} approval={tried.approval} /> : <LeadContact lead={lead} />}
        </div>
        <div className="lead-room">
          <SpacePlan package={chosen} />
          {tried.money && <LeadContact lead={lead} />}
        </div>
      </div>

      <details className="lead-lines" open={hasRoomBelow}>
        <summary>The quote line by line</summary>
        <QuoteLedger quote={quote} />
      </details>

      {isDrafting && (
        <ContractDrawer lead={lead} sender={sender} depositPaid={hold?.deposit === "paid"} isBusy={isBusy} onSent={() => act(() => setLeadStatus(lead.id, "Contract sent"))} onClose={() => setDrafting(false)} />
      )}
    </article>
  );
}

function LeadContact({ lead }: Pick<LeadDetail, "lead">) {
  return (
    <section>
      <h3>{lead.contact.name}</h3>
      {lead.note && <blockquote>{lead.note}</blockquote>}
      {lead.tour && <p>Tour on {shortDay(lead.tour.date)} at {lead.tour.time}</p>}
      <p className="quiet"><a href={`mailto:${lead.contact.email}`}>{lead.contact.email}</a></p>
      <p className="quiet">{lead.source}, {moment(lead.receivedAt)}</p>
    </section>
  );
}

function dateWords({ lead, hold, dateIsFree }: LeadDetail) {
  if (hold) return `On hold until ${moment(hold.expiresAt)}.`;
  if (lead.status === "Booked") return "Booked.";
  return dateIsFree ? "" : "The date is taken.";
}

type NextStepProps = { detail: LeadDetail; isOwner: boolean; isBusy: boolean; act: (request: () => Promise<unknown>) => void; onDraft: () => void };

/** What can happen to the saved quote. Below the floor it first needs the owner's word. */
function NextStep({ detail: { lead, hold, dateIsFree, drafted: { approval, quote } }, isOwner, isBusy, act, onDraft }: NextStepProps) {
  if (lead.status === "Booked" || lead.status === "Lost") return null;
  if (approval === "refused") return <button className="btn" disabled>The owner said no</button>;
  if (approval !== "not-needed" && approval !== "approved") {
    if (!isOwner) return <button className="btn btn-primary" disabled={isBusy || approval === "asked"} onClick={() => act(() => askOwner(lead.id))}><Send /> {approval === "asked" ? "The owner has not answered yet" : "Ask the owner to approve"}</button>;
    return (
      <>
        <button className="btn" disabled={isBusy} onClick={() => act(() => answerQuote(lead.id, "refuse", quote.total))}>Say no</button>
        <button className="btn btn-primary" disabled={isBusy} onClick={() => act(() => answerQuote(lead.id, "approve", quote.total))}><Check /> Approve</button>
      </>
    );
  }
  return (
    <>
      {lead.status === "New" && <button className="btn" disabled={isBusy} onClick={() => act(() => setLeadStatus(lead.id, "Quoted"))}><Check /> Quoted</button>}
      {!hold && dateIsFree && <button className="btn btn-primary" disabled={isBusy} onClick={() => act(() => holdForLead(lead.id))}><Clock /> Hold for 72 hours</button>}
      {hold && <button className="btn btn-primary" onClick={onDraft}><FileText /> Draft contract email</button>}
    </>
  );
}
