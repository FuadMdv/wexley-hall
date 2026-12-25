import type { ReactNode } from "react";

/** The head of every office page: the point of the page, sometimes one line under it, and one thing to do. */
export function OfficeHead({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <header className="office-head">
      <div>
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {children}
    </header>
  );
}
