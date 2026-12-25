import type { Metadata } from "next";
import { LeadBoard } from "@/components/office/LeadBoard";
import { leadDetails } from "@/lib/server/office";
import { currentPerson } from "@/lib/server/people";
import "./leads.css";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage() {
  const person = await currentPerson();
  // The key drops the figures of the previous person when the role is switched.
  return <LeadBoard key={person.id} leads={await leadDetails(person)} sender={person.name} isOwner={person.isOwner} />;
}
