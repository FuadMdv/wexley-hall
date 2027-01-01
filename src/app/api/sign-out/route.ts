import { closeSession } from "@/company/session";

export async function POST() {
  await closeSession();
  return Response.json({ ok: true });
}
