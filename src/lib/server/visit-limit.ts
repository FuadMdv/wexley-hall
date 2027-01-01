const WINDOW = 10 * 60_000;
const MOST_IN_WINDOW = 6;
/** Far more visitors than ten minutes bring. It keeps the list small when somebody invents addresses. */
const MOST_VISITORS = 5_000;

const visits = new Map<string, number[]>();

/**
 * Whether this visitor sends public forms too often. The count is kept by each server on its own, so it stops one
 * eager visitor and not an attack from many places; that is the job of the host's firewall.
 */
export function isTooOften(request: Request, now = Date.now()): boolean {
  // The proxy in front of the app adds the address it saw at the end. A visitor can only make up the ones before it.
  const address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (!address) return false;
  const recent = (visits.get(address) ?? []).filter((at) => at > now - WINDOW);
  if (recent.length >= MOST_IN_WINDOW) return true;
  // Written again, so the visitors who came last stand last.
  visits.delete(address);
  visits.set(address, [...recent, now]);
  if (visits.size > MOST_VISITORS) visits.delete(visits.keys().next().value!);
  return false;
}
