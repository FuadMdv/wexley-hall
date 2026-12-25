"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { messageOf, send } from "@/lib/request";

export function TestPayment({ token }: { token: string }) {
  const router = useRouter();
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pay() {
    setBusy(true);
    try {
      await send(`/api/holds/${token}/test-payment`, "POST");
      router.replace(`/hold/${token}`);
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }
  return (
    <>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={isBusy} onClick={pay}><Check /> Pay $500 in test mode</button>
    </>
  );
}
