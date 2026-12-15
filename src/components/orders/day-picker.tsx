"use client";

import { dayLabel } from "@/lib/download";
import type { DayOption } from "@/lib/orders";

/** A date box plus the next days that have orders, so staff can jump to a busy day in one click. */
export function DayPicker({ value, days, onChange }: { value: string; days: DayOption[]; onChange: (d: string) => void }) {
  const busy = days.filter((d) => d.orders > 0).slice(0, 5);
  return (
    <div className="row wrap" style={{ gap: 8 }}>
      <label className="muted sm" htmlFor="day-input">
        Date
      </label>
      <input id="day-input" type="date" className="input" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
      {busy.map((d) => (
        <button key={d.date} type="button" className={`chip ${d.date === value ? "on" : ""}`} onClick={() => onChange(d.date)}>
          {dayLabel(d.date)} · {d.orders}
        </button>
      ))}
    </div>
  );
}
