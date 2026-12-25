import type { Metadata } from "next";
import { DateChecker } from "@/components/site/DateChecker";
import { packageFrom, type Search } from "@/lib/address";
import { monthOf } from "@/lib/dates";
import { monthOffers } from "@/lib/server/public";

export const metadata: Metadata = { title: "Check a date" };

export default async function CheckPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { type, date, guests, layout } = packageFrom(await searchParams);
  return <DateChecker start={{ type, date, guests, layout }} firstDays={await monthOffers(monthOf(date), guests, layout)} />;
}
