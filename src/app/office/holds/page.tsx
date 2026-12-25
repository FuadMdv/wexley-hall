import type { Metadata } from "next";
import { HoldBoard } from "@/components/office/HoldBoard";
import { holdRows } from "@/lib/server/office";
import "./holds.css";

export const metadata: Metadata = { title: "Holds" };

export default async function HoldsPage() {
  return <HoldBoard holds={await holdRows()} />;
}
