import { today } from "@/lib/clock";
import { officeHoldForm } from "@/lib/forms";
import { placeHold } from "@/lib/server/customers";
import { problem, readBody, requirePerson } from "@/lib/server/requests";
import { store } from "@/lib/server/store";
import { suggestPackage } from "@/lib/suggest";
import { packageSchema } from "@/lib/venue";

/** The office holds a date by phone or for a lead it already has. No deposit is taken. */
export async function POST(request: Request) {
  const access = await requirePerson();
  if ("error" in access) return access.error;
  const body = await readBody(request, officeHoldForm);
  if ("error" in body) return body.error;
  const input = body.data;
  const lead = "leadId" in input ? (await store.read()).leads.find((item) => item.id === input.leadId) : undefined;
  if ("leadId" in input && !lead) return problem("We could not find this lead.", 404);

  const wanted = packageSchema.safeParse("leadId" in input ? lead!.package : suggestPackage(input));
  if (!wanted.success) return problem(wanted.error.issues[0].message, 400);
  if (wanted.data.date <= today()) return problem("This date has passed.", 400);

  const hold = await placeHold({ package: wanted.data, contact: "leadId" in input ? lead!.contact : input.contact, withDeposit: false, existing: lead });
  return hold ? Response.json({ id: hold.id }, { status: 201 }) : problem("This room is already taken on that day.", 409);
}
