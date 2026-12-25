import type { Metadata } from "next";
import "./base.css";
import "./plan.css";

export const metadata: Metadata = {
  title: { default: "Wexley Hall", template: "%s | Wexley Hall" },
  description: "A brick event hall in Germantown, Nashville. See your date and price online.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
