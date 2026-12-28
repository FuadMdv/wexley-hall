"use client";

import { Check, Clock, FileText, Mail, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { longDay, moment, shortDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { LeadDetail } from "@/lib/server/office";
import { capacity, MIN_GUESTS, spaceNames } from "@/lib/venue";
import { QuoteLedger } from "../QuoteLedger";
import { Slider } from "../Slider";
import { SpacePlan } from "../SpacePlan";
import { ContractDrawer } from "./ContractDrawer";
import { answerQuote, askOwner, changeQuote, holdForLead, setLeadStatus } from "./leadRequests";
import { BlueCard } from "./BlueCard";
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
    <article className="lead-scene">
      <section className="card lead-room">
        <header className="card-head">
          <h2>{spaceNames[chosen.space]}</h2>
          <span className="quiet">{longDay(chosen.date)}. {dateWords(detail)}</span>
        </header>
        <SpacePlan package={chosen} height={340} />
        {!isSettledPrice && (
          <div className="quote-sliders">
            <Slider label="Guests" shown={String(change.guests)} value={change.guests} min={MIN_GUESTS} max={capacity[chosen.space][chosen.layout]} isDisabled={isBusy} onChange={(guests) => tryChange({ guests })} />
            <DiscountSlider value={change.discountPercent} isDisabled={isBusy} onChange={(discountPercent) => tryChange({ discountPercent })} />
          </div>
        )}
      </section>
      <BlueCard
        icon={<FileText />}
        side={quote.discountPercent > 0 && <span>{quote.discountPercent}% off</span>}
        title={`Quote for ${lead.name}`}
        value={usd(quote.total)}
        actions={
          <>
            {isChanged
              ? <button className="btn" disabled={isBusy || !isSettled} onClick={() => act(() => changeQuote(lead.id, change))}><Check /> Save the quote</button>
              : <NextStep detail={detail} isOwner={isOwner} isBusy={isBusy} act={act} onDraft={() => setDrafting(true)} />}
            {isOpen && <button className="btn btn-quiet" disabled={isBusy} onClick={() => act(() => setLeadStatus(lead.id, "Lost"))}><X /> Lost</button>}
          </>
        }
      >
        {tried.money && <QuoteOutcome money={tried.money} />}
        {(error || problem) && <p role="alert">{error || problem}</p>}
      </BlueCard>
      <LeadContact lead={lead} />
      <details className="card lead-lines">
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
    <section className="card lead-contact">
      <i className="round"><Mail /></i>
      <div>
        <h3>{lead.contact.name}</h3>
        <p className="quiet"><a href={`mailto:${lead.contact.email}`}>{lead.contact.email}</a>, {lead.source.toLowerCase()}, {moment(lead.receivedAt)}</p>
        {lead.note && <blockquote>{lead.note}</blockquote>}
        {lead.tour && <p>Tour on {shortDay(lead.tour.date)} at {lead.tour.time}</p>}
      </div>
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
    if (!isOwner) return <button className="btn" disabled={isBusy || approval === "asked"} onClick={() => act(() => askOwner(lead.id))}><Send /> {approval === "asked" ? "The owner has not answered yet" : "Ask the owner to approve"}</button>;
    return (
      <>
        <button className="btn" disabled={isBusy} onClick={() => act(() => answerQuote(lead.id, "approve", quote.total))}><Check /> Approve</button>
        <button className="btn btn-quiet" disabled={isBusy} onClick={() => act(() => answerQuote(lead.id, "refuse", quote.total))}><X /> Say no</button>
      </>
    );
  }
  return (
    <>
      {!hold && dateIsFree && <button className="btn" disabled={isBusy} onClick={() => act(() => holdForLead(lead.id))}><Clock /> Hold for 72 hours</button>}
      {hold && <button className="btn" onClick={onDraft}><FileText /> Draft contract email</button>}
      {lead.status === "New" && <button className="btn btn-quiet" disabled={isBusy} onClick={() => act(() => setLeadStatus(lead.id, "Quoted"))}><Check /> Quoted</button>}
    </>
  );
}
