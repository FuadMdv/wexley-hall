"use client";

import { Check, FileText, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { monthDay } from "@/lib/dates";
import { usd } from "@/lib/money";
import type { OpenQuote } from "@/lib/server/home";
import { capacity, MIN_GUESTS, spaceNames } from "@/lib/venue";
import { Slider } from "../../Slider";
import { SpacePlan } from "../../SpacePlan";
import { BlueCard } from "../BlueCard";
import { DiscountSlider } from "../DiscountSlider";
import { answerQuote, askOwner, changeQuote, setLeadStatus } from "../leadRequests";
import { useAction } from "../useAction";
import { useQuoteTrial } from "../useQuoteTrial";

type SceneProps = { open: OpenQuote; isOwner: boolean; onDone: (message: string) => void; children: ReactNode };

/** The room as it would stand on the day. More guests bring more tables, and the price and the profit follow. */
export function QuoteScene({ open: { lead, dateIsFree, drafted }, isOwner, onDone, children }: SceneProps) {
  const router = useRouter();
  const { isBusy, error, run } = useAction();
  const { change, tried, isChanged, isSettled, problem, tryChange } = useQuoteTrial(lead, drafted);
  const { quote, approval, money } = tried;
  const chosen = { ...lead.package, guests: change.guests };
  const isWaiting = isBusy || !isSettled;
  const mayGoOut = approval === "not-needed" || approval === "approved";
  const profit = money.after.profit;

  /** Saves what was tried, does the step, and reads the page again. */
  const act = (step: () => Promise<unknown>, message = "") => run(async () => {
    if (isChanged) await changeQuote(lead.id, change);
    await step();
    onDone(message);
    router.refresh();
  });
  const markQuoted = () => setLeadStatus(lead.id, "Quoted");
  const sentence = `${lead.name} is quoted at ${usd(quote.total)}.`;
  const approve = () => act(async () => {
    await answerQuote(lead.id, "approve", quote.total);
    await markQuoted();
  }, sentence);
  const refuse = () => act(() => answerQuote(lead.id, "refuse", quote.total), `You said no to ${lead.name} at ${usd(quote.total)}.`);

  return (
    <>
      <section className="card quote-room">
        <header className="card-head">
          <h2>{spaceNames[chosen.space]}</h2>
          <span className={dateIsFree ? "quiet" : "bad"}>{monthDay(chosen.date)}, {dateIsFree ? "the date is free" : "the date is taken"}</span>
        </header>
        <SpacePlan package={chosen} height={236} />
        <div className="quote-sliders">
          <Slider label="Guests" shown={String(change.guests)} value={change.guests} min={MIN_GUESTS} max={capacity[chosen.space][chosen.layout]} isDisabled={isBusy} onChange={(guests) => tryChange({ guests })} />
          <DiscountSlider value={change.discountPercent} isDisabled={isBusy} onChange={(discountPercent) => tryChange({ discountPercent })} />
        </div>
      </section>
      <BlueCard
        icon={<FileText />}
        side={children}
        title={`Quote for ${lead.name}`}
        value={usd(quote.total)}
        actions={
          <>
            {mayGoOut && <button className="btn" disabled={isWaiting} onClick={() => act(markQuoted, sentence)}><Check /> Use this quote</button>}
            {!mayGoOut && isOwner && <button className="btn" disabled={isWaiting || approval === "refused"} onClick={approve}><Check /> Approve at {change.discountPercent}% off</button>}
            {!mayGoOut && isOwner && approval === "asked" && <button className="btn btn-quiet" disabled={isWaiting} onClick={refuse}><X /> Say no</button>}
            {!mayGoOut && !isOwner && (
              <button className="btn" disabled={isWaiting || approval !== "needed"} onClick={() => act(() => askOwner(lead.id))}>
                <Send /> {{ needed: "Ask the owner", asked: "The owner has not answered", refused: "The owner said no" }[approval]}
              </button>
            )}
          </>
        }
      >
        <p><b>{usd(Math.abs(profit))}</b> {profit < 0 ? "is what we lose" : "is what we earn"}</p>
        {(error || problem) && <p role="alert">{error || problem}</p>}
      </BlueCard>
    </>
  );
}
