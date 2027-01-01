import { today } from "@/lib/clock";
import { tourForm } from "@/lib/forms";
import { addLead } from "@/lib/server/customers";
import { tourDays } from "@/lib/server/public";
import { problem, readBody, TOO_OFTEN } from "@/lib/server/requests";
import { isTooOften } from "@/lib/server/visit-limit";
import { suggestPackage } from "@/lib/suggest";

export async function POST(request: Request) {
  if (isTooOften(request)) return problem(TOO_OFTEN, 429);
  const body = await readBody(request, tourForm);
  if ("error" in body) return body.error;
  const { contact, type, date, guests, tourDate, tourTime, note } = body.data;
  if (date <= today()) return problem("Please pick an event date in the future.", 400);
  const day = (await tourDays()).find((item) => item.date === tourDate);
  const isAdded = day?.times.includes(tourTime) && await addLead({ contact, package: suggestPackage({ type, date, guests }), source: "Website", status: "Tour booked", note, tour: { date: tourDate, time: tourTime } });
  if (!isAdded) return problem("This time has just been taken. Please pick another one.", 409);
  return Response.json({ date: tourDate, time: tourTime }, { status: 201 });
}
