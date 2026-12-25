import { PERIODS, profitReport } from "@/lib/server/office";
import { problem, requireProfitAccess } from "@/lib/server/requests";

export async function GET(request: Request) {
  const access = await requireProfitAccess();
  if ("error" in access) return access.error;
  const asked = new URL(request.url).searchParams.get("period");
  const period = PERIODS.find((item) => item === asked);
  return period ? Response.json(await profitReport(period)) : problem("The period is finished or ahead.", 400);
}
