"use client";

import type { ReactNode } from "react";
import { Drawer } from "../Drawer";
import { useMedia } from "../useMedia";

/** Details of what was picked: beside the drawing on a wide screen, over it on a narrow one. */
export function Beside({ title, drawerBelow, isPicked, onClose, isBare, children }: {
  title: string;
  /** The window width where the space beside runs out. The same number stands in the CSS of the page. */
  drawerBelow: number;
  /** False for the item chosen by the screen itself: a phone should not open on a panel nobody asked for. */
  isPicked: boolean;
  onClose: () => void;
  /** The content is a card of its own. */
  isBare?: boolean;
  children: ReactNode;
}) {
  const isNarrow = useMedia(`(max-width: ${drawerBelow}px)`);
  if (!isNarrow) return <aside className={isBare ? undefined : "card"} aria-label={title}>{children}</aside>;
  return isPicked ? <Drawer title={title} onClose={onClose}>{children}</Drawer> : null;
}
