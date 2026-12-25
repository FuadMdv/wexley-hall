"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** Side panel for one row's details. Mount it to open; Escape, the cross and a click outside close it. */
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);

  return (
    <dialog ref={ref} className="drawer" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="drawer-head">
        <h2>{title}</h2>
        <button className="btn" onClick={onClose}><X /> Close</button>
      </div>
      <div className="drawer-body">{children}</div>
    </dialog>
  );
}
