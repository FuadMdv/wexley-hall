/** Calls one of our routes from the browser. A refusal becomes an Error with the server's own words. */
export async function send<T>(url: string, method: "GET" | "POST" | "PUT" | "PATCH" = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new Error("There is no connection. Please try again.");
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error ?? "Something went wrong. Please try again.");
  return answer as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");
