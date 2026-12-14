/* Inline SVG charts ported from the admin design reference (no chart library). */

export function BarChart({ labels, values, label }: { labels: string[]; values: number[]; label: string }) {
  const h = 190;
  const left = 44; // room for the £ axis labels
  const w = Math.max(360, labels.length * 46 + left);
  const max = Math.max(...values, 1);
  const top = 12;
  const plot = h - top;
  const step = (w - left - 8) / labels.length;
  const bw = Math.min(26, step - 8);
  const ticks = [0, 0.5, 1];
  const money = (v: number) => (v >= 1000 ? `£${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `£${Math.round(v)}`);
  return (
    <svg viewBox={`0 0 ${w} ${h + 28}`} style={{ width: "100%", height: "auto" }} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
      <defs>
        <linearGradient id="cc-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8C46A" />
          <stop offset="100%" stopColor="#B98B2E" />
        </linearGradient>
      </defs>
      <g className="chart-grid">
        {ticks.map((t) => {
          const y = top + plot - plot * t;
          return (
            <g key={t}>
              <line x1={left} y1={y} x2={w - 4} y2={y} strokeDasharray={t === 0 ? undefined : "3 4"} stroke={t === 0 ? "#E7E1D2" : undefined} />
              <text x={left - 8} y={y + 3.5} textAnchor="end" fontSize={9.5} fill="#8a8e7e">
                {money(max * t)}
              </text>
            </g>
          );
        })}
      </g>
      {labels.map((l, i) => {
        const v = values[i];
        const bh = Math.round((plot * v) / max);
        const x = left + 6 + i * step;
        return (
          <g key={i}>
            <title>{`${l}: £${v.toFixed(2)}`}</title>
            <rect x={x} y={top + plot - bh} width={bw} height={Math.max(bh, 2)} rx={5} fill="url(#cc-bar)" />
            <text x={x + bw / 2} y={h + 14} textAnchor="middle" fontSize={9.5} fill="#6E7263">
              {l}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export const DONUT_COLORS = ["#0F2418", "#E8C46A", "#3D6B8E", "#2E6B46", "#A8742A", "#B3452F", "#6E7263", "#C9A95B"];

export function Donut({ segments }: { segments: { label: string; value: number }[] }) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const R = 54, r = 34, cx = 70, cy = 70;
  const rad = (a: number) => (a * Math.PI) / 180;
  // Start angle of each segment: -90° (12 o'clock) plus everything before it.
  const starts = segments.map((_, i) => -90 + (segments.slice(0, i).reduce((a, s) => a + s.value, 0) / total) * 360);
  const p = (rr: number, a: number) => `${(cx + rr * Math.cos(rad(a))).toFixed(1)} ${(cy + rr * Math.sin(rad(a))).toFixed(1)}`;
  const arcs = segments.map((sg, i) => {
    const frac = sg.value / total;
    if (frac <= 0) return null;
    const a1 = starts[i];
    const a2 = a1 + frac * 360;
    const large = frac > 0.5 ? 1 : 0;
    const d = `M${p(R, a1)} A${R} ${R} 0 ${large} 1 ${p(R, a2)} L${p(r, a2)} A${r} ${r} 0 ${large} 0 ${p(r, a1)} Z`;
    return (
      <path key={sg.label} d={d} fill={DONUT_COLORS[i % DONUT_COLORS.length]}>
        <title>{`${sg.label}: ${sg.value}`}</title>
      </path>
    );
  });
  return (
    <div className="row wrap" style={{ gap: 20, alignItems: "center" }}>
      <svg viewBox="0 0 140 140" style={{ width: 140, height: 140, flex: "none" }} role="img" aria-label={`Orders by status, ${total} in total`}>
        {arcs}
        <text x="70" y="66" textAnchor="middle" fontSize="20" fontWeight="800" fill="#0F2418">
          {total}
        </text>
        <text x="70" y="82" textAnchor="middle" fontSize="9" fill="#6E7263">
          TOTAL
        </text>
      </svg>
      <div className="legend">
        {segments.map((sg, i) => (
          <div className="li" key={sg.label}>
            <span className="sw" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <span className="grow">{sg.label}</span>
            <b>{sg.value}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListBar({ label, value, max, extra }: { label: string; value: number; max: number; extra: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div className="spread sm">
        <span className="b">{label}</span>
        <span className="muted">{extra}</span>
      </div>
      <div className="bar-bg mt8">
        <div className="bar-fill" style={{ width: `${Math.round((value / max) * 100)}%` }} />
      </div>
    </div>
  );
}
