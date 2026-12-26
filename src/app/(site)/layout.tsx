import { Landmark } from "lucide-react";
import Link from "next/link";
import { photographers } from "@/lib/photos";
import "./site.css";

// Dates and prices are read when the page is opened, not when the site is built.
export const dynamic = "force-dynamic";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <header className="site-head">
        <Link className="site-name" href="/site"><span className="brand-mark"><Landmark /></span>Wexley Hall</Link>
        <nav>
          <Link href="/check">Check a date</Link>
          <Link href="/build">Build your event</Link>
          <Link href="/tour">Book a tour</Link>
        </nav>
        <Link href="/office" className="office-link">Events office</Link>
      </header>
      <main>{children}</main>
      <footer className="site-foot">
        <p><b>Wexley Hall</b><br />Monroe Street, Germantown, Nashville<br /><a href="mailto:events@wexleyhall.example">events@wexleyhall.example</a></p>
        <nav>
          <Link href="/check">Check a date</Link>
          <Link href="/build">Build your event</Link>
          <Link href="/tour">Book a tour</Link>
          <Link href="/office">Events office</Link>
        </nav>
        <small>Photographs from Unsplash by {photographers.join(", ")}. Wexley Hall is an invented venue.</small>
      </footer>
    </div>
  );
}
