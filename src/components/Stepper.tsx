"use client";

import { Minus, Plus } from "lucide-react";

export function Stepper({ value, min = 1, max, onChange, label, small }: { value: number; min?: number; max: number; onChange(v: number): void; label: string; small?: boolean }) {
  return (
    <div className={`stepper${small ? " stepper-sm" : ""}`} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Quitar uno"><Minus size={small ? 14 : 16} aria-hidden /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Agregar uno"><Plus size={small ? 14 : 16} aria-hidden /></button>
    </div>
  );
}
