"use client";

import { Armchair, CalendarSearch, Footprints } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/check", label: "Check a date", Icon: CalendarSearch },
  { href: "/build", label: "Build your event", Icon: Armchair },
  { href: "/tour", label: "Book a tour", Icon: Footprints },
];

export function SiteNav() {
  const path = usePathname();
  return (
    <nav aria-label="Pages">
      {PAGES.map(({ href, label, Icon }) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}><Icon />{label}</Link>)}
    </nav>
  );
}
