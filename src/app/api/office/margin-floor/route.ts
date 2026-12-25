import { marginFloorForm } from "@/lib/forms";
import { readBody, requireOwner, requireProfitAccess } from "@/lib/server/requests";
import { store } from "@/lib/server/store";

export async function GET() {
  const access = await requireProfitAccess();
  if ("error" in access) return access.error;
  return Response.json({ percent: (await store.read()).settings.marginFloorPercent });
}

export async function PUT(request: Request) {
  const access = await requireOwner();
  if ("error" in access) return access.error;
  const body = await readBody(request, marginFloorForm);
  if ("error" in body) return body.error;
  await store.setMarginFloor(body.data.percent);
  return Response.json(body.data);
}
