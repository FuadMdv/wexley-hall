"use client";

import { Lock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { messageOf, send } from "@/lib/request";
import type { Package } from "@/lib/venue";
import { Field } from "../Field";

export function HoldForm({ package: chosen }: { package: Package }) {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { name, email, company } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const { checkout } = await send<{ checkout: string }>("/api/holds", "POST", { package: chosen, contact: { name, email, company: company || undefined } });
      window.location.assign(checkout);
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <Field label="Your name"><input className="input" name="name" autoComplete="off" required minLength={2} /></Field>
      <Field label="Email"><input className="input" name="email" type="email" autoComplete="off" required /></Field>
      <Field label="Company, if there is one"><input className="input" name="company" autoComplete="off" /></Field>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={isBusy}><Lock /> Continue to the $500 deposit</button>
      <p className="quiet">We keep the date for 30 minutes while you pay. This is a demo. Please use a made-up name and email. No real money is taken.</p>
    </form>
  );
}
