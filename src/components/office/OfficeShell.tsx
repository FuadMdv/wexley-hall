"use client";

import { Globe, Landmark } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** `icon` is a rendered element, so the server layout can pass the menu in. */
export type MenuItem = { href: string; label: string; icon: ReactNode; count?: number };

/** Menu on the left. On a phone the brand and the person move to the top, and the menu to the bottom. */
export function OfficeShell({ menu, person, children }: { menu: MenuItem[]; person: ReactNode; children: ReactNode }) {
  const path = usePathname();
  return (
    <div className="office">
      <aside className="office-side">
        <div className="brand">
          <span className="brand-mark"><Landmark /></span>
          <b>Wexley Hall</b>
        </div>
        <nav className="menu" aria-label="Office">
          {menu.map(({ href, label, icon, count }) => (
            // The address of the home is the start of all the others, so each one has to match exactly.
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
              {icon}
              {label}
              {count ? <span>{count}</span> : null}
            </Link>
          ))}
        </nav>
        <Link className="public-link" href="/site"><Globe /> Public site</Link>
        {person}
      </aside>
      <main className="office-main">
        <div className="page">{children}</div>
      </main>
    </div>
  );
}
