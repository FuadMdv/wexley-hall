import { HOLD_HOURS } from "@/lib/holds";

/** The 72 hours of a hold as one bar: gray has passed, blue is left. */
export function HourBar({ left }: { left: number }) {
  return <div className="hour-bar" aria-hidden="true"><i style={{ width: `${(left / HOLD_HOURS) * 100}%` }} /></div>;
}
