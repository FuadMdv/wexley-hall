"use client";

import { useEffect, useState } from "react";
import { messageOf, send } from "@/lib/request";
import type { DayOffer } from "@/lib/server/public";
import { fits, MIN_GUESTS, type Layout, type SpaceId } from "@/lib/venue";

type Known = Record<string, DayOffer[]>;

/** The days of a month with the state and price of every room. A month is asked for once. */
export function useMonthDays(month: string, first: Known = {}) {
  const [known, setKnown] = useState(first);
  const [error, setError] = useState("");
  const days = known[month];

  useEffect(() => {
    if (days) return;
    let isCurrent = true;
    // The state of a room does not depend on the guests, so what fits is worked out here, without asking again.
    send<{ days: DayOffer[] }>(`/api/availability?month=${month}&guests=${MIN_GUESTS}&layout=seated`).then(
      (answer) => { if (isCurrent) { setKnown((all) => ({ ...all, [month]: answer.days })); setError(""); } },
      (problem) => { if (isCurrent) setError(messageOf(problem)); },
    );
    return () => { isCurrent = false; };
  }, [month, days]);

  return { days, error };
}

export type Party = { layout: Layout; guests: number };
export const offersFor = (day: DayOffer, { layout, guests }: Party) => day.spaces.filter((offer) => fits(offer.space, layout, guests));
export const freeSpaces = (day: DayOffer, party: Party): SpaceId[] => offersFor(day, party).filter((offer) => offer.state === "free").map((offer) => offer.space);
