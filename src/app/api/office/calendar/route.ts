import { calendarMonth } from "@/lib/server/office";
import { problem, requirePerson } from "@/lib/server/requests";

export async function GET(request: Request) {
  const access = await requirePerson();
  if ("error" in access) return access.error;
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return problem("Please give a month such as 2026-06.", 400);
  return Response.json(await calendarMonth(month, access.person));
}
