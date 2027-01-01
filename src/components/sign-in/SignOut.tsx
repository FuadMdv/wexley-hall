"use client";

import { LogOut } from "lucide-react";
import styles from "./sign-in.module.css";

/** Takes the place of the demo's switch between people. */
export function SignOut({ name }: { name: string }) {
  async function signOut() {
    const response = await fetch("/api/sign-out", { method: "POST" }).catch(() => null);
    if (response?.ok) window.location.replace("/sign-in");
  }
  return (
    <button className={styles.out} onClick={signOut} aria-label={`Sign out ${name}`} title={`${name}, sign out`}>
      <LogOut /><span><b>{name}</b><small>Sign out</small></span>
    </button>
  );
}
