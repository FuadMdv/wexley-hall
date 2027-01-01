import { createHash } from "node:crypto";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** The tables use uuids, the app also makes short ids such as "check-12". The same short id always gives the same uuid. */
export function uuidOf(id: string): string {
  if (UUID.test(id)) return id;
  const hex = createHash("sha256").update(id).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), `8${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)].join("-");
}

export const uuidOrNull = (id: string | null) => (id === null ? null : uuidOf(id));
