import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { OfficeHead } from "@/components/office/OfficeHead";
import { ProfitBoard } from "@/components/office/ProfitBoard";
import { profitReport } from "@/lib/server/office";
import { currentPerson } from "@/lib/server/people";
import "./profit.css";

export const metadata: Metadata = { title: "Profit" };

export default async function ProfitPage() {
  const person = await currentPerson();
  if (!person.seesProfit) {
    return (
      <OfficeHead title="Profit" note="Only the events director and the owner see costs and profit.">
        <Link className="btn" href="/office/calendar"><ArrowLeft /> Back to the calendar</Link>
      </OfficeHead>
    );
  }
  return <ProfitBoard first={await profitReport("finished")} />;
}
