"use client";

import { useState } from "react";
import { messageOf } from "@/lib/request";

/** Runs one request at a time and keeps its error for the screen. */
export function useAction() {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }
  return { isBusy, error, run };
}
