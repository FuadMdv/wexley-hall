import type { Metadata } from "next";
import { PackageBuilder } from "@/components/site/PackageBuilder";
import { packageFrom, type Search } from "@/lib/address";

export const metadata: Metadata = { title: "Build your event" };

export default async function BuildPage({ searchParams }: { searchParams: Promise<Search> }) {
  return <PackageBuilder start={packageFrom(await searchParams)} />;
}
