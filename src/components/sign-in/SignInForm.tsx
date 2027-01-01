"use client";

import { useState, type FormEvent } from "react";
import styles from "./sign-in.module.css";

export function SignInForm({ company, mark, home }: { company: string; mark: React.ReactNode; home: string }) {
  const [problem, setProblem] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setProblem("");
    try {
      const response = await fetch("/api/sign-in", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      // A full load, so nothing seen by the person before stays in this tab.
      if (response.ok) return window.location.replace(home);
      setProblem((await response.json()).message);
    } catch {
      setProblem("No connection. Please try again.");
    }
    setIsSending(false);
  }

  return (
    <main className={styles.screen}>
      <form className={styles.form} onSubmit={submit}>
        <h1>{mark}{company}</h1>
        <label>Email<input name="email" type="email" autoComplete="username" required autoFocus /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {problem && <p role="alert">{problem}</p>}
        <button disabled={isSending}>Sign in</button>
      </form>
    </main>
  );
}
