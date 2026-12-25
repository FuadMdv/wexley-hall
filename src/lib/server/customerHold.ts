import { notFound } from "next/navigation";
import { store } from "./store";

/** Opens a hold by the token in the customer's link. */
export async function customerHold(token: string) {
  const hold = (await store.read()).holds.find((item) => item.token === token);
  return hold ?? notFound();
}
