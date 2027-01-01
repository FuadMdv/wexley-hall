import type { Metadata } from "next";
import { clockAttribute } from "@/company/clock";
import "./base.css";
import "./plan.css";

export const metadata: Metadata = {
  title: { default: "Wexley Hall", template: "%s | Wexley Hall" },
  description: "The events office of a brick hall in Nashville: the calendar, the quotes and what each evening earns.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...clockAttribute()}>
      <body>{children}</body>
    </html>
  );
}
