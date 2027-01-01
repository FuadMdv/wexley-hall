import { z } from "zod";
import { lastMonth, today } from "@/lib/clock";
import { monthOf } from "@/lib/dates";
import { monthOffers } from "@/lib/server/public";
import { problem } from "@/lib/server/requests";
import { LAYOUTS, MAX_GUESTS, MIN_GUESTS } from "@/lib/venue";

const query = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  guests: z.coerce.number().int().min(MIN_GUESTS).max(MAX_GUESTS),
  layout: z.enum(LAYOUTS),
});

export async function GET(request: Request) {
  const asked = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!asked.success) return problem("Please check the month, the guests and the layout.", 400);
  const { month, guests, layout } = asked.data;
  if (month < monthOf(today()) || month > lastMonth()) return problem("We take bookings for the next twelve months.", 400);
  return Response.json({ days: await monthOffers(month, guests, layout) });
}
