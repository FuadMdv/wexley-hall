"use client";

import { useEffect, useState } from "react";
import { messageOf, send } from "@/lib/request";
import type { EventDetail } from "@/lib/server/office";

/** Reads one event, and keeps the one before on the screen until the answer is here. */
export function useEvent(id: string) {
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let isCurrent = true;
    send<EventDetail>(`/api/office/events/${id}`).then(
      (answer) => { if (isCurrent) { setEvent(answer); setError(""); } },
      (problem) => isCurrent && setError(messageOf(problem)),
    );
    return () => { isCurrent = false; };
  }, [id]);
  return { event, error, setEvent };
}
