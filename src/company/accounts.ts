import { createHash, randomBytes } from "node:crypto";
import type { Db } from "@/lib/shared-state";
import { hashPassword, isPassword } from "./password";
import type { Row } from "./table-state";

export const SESSION_HOURS = 12;
const TRIES_BEFORE_LOCK = 5;
const LOCK_MINUTES = 15;

/** Why a sign-in was refused. The message is written for the person at the screen. */
export class SignInProblem extends Error {
  constructor(readonly status: 401 | 404 | 422 | 429, message: string) {
    super(message);
  }
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
// Checked when the email is unknown, so the time of the answer does not tell which emails exist.
const nobody = hashPassword(randomBytes(16).toString("hex"));

/** Creates the account or gives it a new password. A new password ends every open session. */
export async function saveAccount(db: Db, personId: string, email: string, password: string) {
  if (password.length < 12) throw new SignInProblem(422, "Use at least 12 characters.");
  const hash = await hashPassword(password);
  await db.transaction(async (query) => {
    await query(
      `insert into accounts (person_id, email, password_hash) values ($1, $2, $3)
       on conflict (person_id) do update set email = excluded.email, password_hash = excluded.password_hash, failed_tries = 0, locked_until = null`,
      [personId, email.toLowerCase(), hash],
    );
    await query("delete from sessions where person_id = $1", [personId]);
  });
}

/** Returns the token for the cookie. Only its hash is saved, so a copy of the table opens nothing. */
export async function signIn(db: Db, email: string, password: string): Promise<string> {
  // The try is counted before the password is checked, so many guesses at once cannot slip past the limit.
  const [account] = await db.query(
    `update accounts set
       failed_tries = case when locked_until <= now() then 1 else failed_tries + 1 end,
       locked_until = case when locked_until > now() then locked_until
         when locked_until is null and failed_tries + 1 >= $2 then now() + make_interval(mins => $3) end
     where email = $1 returning person_id, password_hash, failed_tries`,
    [email.toLowerCase(), TRIES_BEFORE_LOCK, LOCK_MINUTES],
  );
  if (account && Number(account.failed_tries) > TRIES_BEFORE_LOCK) throw new SignInProblem(429, `Too many tries. Wait ${LOCK_MINUTES} minutes.`);
  const matches = await isPassword(password, String(account?.password_hash ?? (await nobody)));
  if (!account || !matches) throw new SignInProblem(401, "The email or the password is wrong.");

  const token = randomBytes(32).toString("base64url");
  await db.query("update accounts set failed_tries = 0, locked_until = null where person_id = $1", [account.person_id]);
  await db.query("delete from sessions where expires_at <= now()");
  await db.query("insert into sessions (token_hash, person_id, expires_at) values ($1, $2, now() + make_interval(hours => $3))", [
    tokenHash(token), account.person_id, SESSION_HOURS,
  ]);
  return token;
}

/** The row in `staff` of the person who holds this token. */
export async function staffOf(db: Db, token: string): Promise<Row | null> {
  const [person] = await db.query(
    "select staff.* from sessions join staff on staff.id = sessions.person_id where token_hash = $1 and expires_at > now()",
    [tokenHash(token)],
  );
  return person ?? null;
}

export async function endSession(db: Db, token: string) {
  await db.query("delete from sessions where token_hash = $1", [tokenHash(token)]);
}
