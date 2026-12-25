import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OfficeHome } from "@/components/office/home/OfficeHome";
import { officeHome } from "@/lib/server/home";
import { currentPerson } from "@/lib/server/people";
import "./home.css";

export const metadata: Metadata = { title: "Home" };

/** The home is about profit, so people who do not see profit start with the calendar. */
export default async function HomePage() {
  const person = await currentPerson();
  if (!person.seesProfit) redirect("/office/calendar");
  return <OfficeHome person={person} home={await officeHome(person)} />;
}
