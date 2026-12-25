import { send } from "@/lib/request";

/** What the office can do with a lead. */
export type QuoteChange = { guests: number; discountPercent: number };

export const setLeadStatus = (id: string, status: "Quoted" | "Contract sent" | "Lost") => send(`/api/office/leads/${id}`, "PATCH", { status });
export const changeQuote = (id: string, change: Partial<QuoteChange>) => send(`/api/office/leads/${id}`, "PATCH", change);
export const holdForLead = (leadId: string) => send("/api/office/holds", "POST", { leadId });
export const askOwner = (id: string) => send(`/api/office/leads/${id}/approval`, "POST", { action: "ask" });
/** `total` is the price the owner looked at. */
export const answerQuote = (id: string, action: "approve" | "refuse", total: number) => send(`/api/office/leads/${id}/approval`, "POST", { action, total });
