import { cookies } from "next/headers";
import { endSession, SESSION_HOURS, signIn, SignInProblem, staffOf } from "./accounts";
import { companyDatabase } from "./database";
import type { Row } from "./table-state";

const COOKIE = "session";

/** Null when nobody is signed in. */
export async function signedInStaff(): Promise<Row | null> {
  const db = companyDatabase();
  const token = (await cookies()).get(COOKIE)?.value;
  return db && token ? staffOf(db, token) : null;
}

export async function openSession(email: string, password: string) {
  const db = companyDatabase();
  if (!db) throw new SignInProblem(404, "The demo has no accounts.");
  const token = await signIn(db, email, password);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: SESSION_HOURS * 3600,
  });
}

export async function closeSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  const db = companyDatabase();
  if (db && token) await endSession(db, token);
  jar.delete(COOKIE);
}
