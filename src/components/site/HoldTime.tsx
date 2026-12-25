import { moment } from "@/lib/dates";
import { HourBar } from "../HourBar";

/** The hours of a hold from now to its end. */
export function HoldTime({ left, end }: { left: number; end: string }) {
  return (
    <div className="hold-time">
      <HourBar left={left} />
      <p><span>{left} hours left</span><span>{moment(end)}</span></p>
    </div>
  );
}
