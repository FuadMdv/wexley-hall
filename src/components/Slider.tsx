import type { CSSProperties } from "react";

export type SliderProps = { label: string; value: number; shown: string; min: number; max: number; isDisabled?: boolean; onChange: (value: number) => void };

export function Slider({ label, value, shown, min, max, isDisabled, onChange }: SliderProps) {
  return (
    <label className="slider">
      <span>{label} <b>{shown}</b></span>
      <input type="range" min={min} max={max} value={value} disabled={isDisabled} onChange={(e) => onChange(Number(e.target.value))} style={{ "--at": (value - min) / (max - min) } as CSSProperties} />
    </label>
  );
}
