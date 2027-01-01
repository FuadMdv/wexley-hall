import { CalendarDays, ChartNoAxesColumn, Clock, House, Inbox } from "lucide-react";
import type { Metadata } from "next";
import { OfficeShell, type MenuItem } from "@/components/office/OfficeShell";
import { PersonSwitch } from "@/components/office/PersonSwitch";
import { SignOut } from "@/components/sign-in/SignOut";
import { menuCounts } from "@/lib/server/office";
import { currentPerson, isDemo, people } from "@/lib/server/people";
import "./shell.css";
import "./office.css";

export const metadata: Metadata = { title: { default: "Events office", template: "%s | Wexley Hall office" } };
// Every screen depends on the person and on live records.
export const dynamic = "force-dynamic";

export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  // Nobody's data is read before we know who is asking.
  const person = await currentPerson();
  const counts = await menuCounts();
  const menu: MenuItem[] = [
    ...(person.seesProfit ? [{ href: "/office", label: "Home", icon: <House /> }] : []),
    { href: "/office/calendar", label: "Calendar", icon: <CalendarDays /> },
    { href: "/office/leads", label: "Leads", icon: <Inbox />, count: counts.leads },
    { href: "/office/holds", label: "Holds", icon: <Clock />, count: counts.holds },
    ...(person.seesProfit ? [{ href: "/office/profit", label: "Profit", icon: <ChartNoAxesColumn /> }] : []),
  ];
  return (
    <OfficeShell menu={menu} person={isDemo() ? <PersonSwitch people={people.map(({ id, name, role }) => ({ id, name, role }))} current={person.id} /> : <SignOut name={person.name} />}>
      {children}
    </OfficeShell>
  );
}
