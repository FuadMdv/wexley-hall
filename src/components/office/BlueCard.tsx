import type { ReactNode } from "react";

type BlueCardProps = { icon: ReactNode; title: string; /** What stands at the right end, across from the icon. */ side?: ReactNode; value: string; children?: ReactNode; /** The buttons. */ actions?: ReactNode };

/** The one thing to decide on a page: its name, a large figure, a few words and the buttons. */
export function BlueCard({ icon, title, side, value, children, actions }: BlueCardProps) {
  return (
    <section className="blue-card" aria-label={title}>
      <header><i>{icon}</i>{side}</header>
      <h2>{title}</h2>
      <strong>{value}</strong>
      {children}
      {actions && <footer>{actions}</footer>}
    </section>
  );
}
