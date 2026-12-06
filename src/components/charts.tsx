/* Inline SVG charts ported from the admin design reference (no chart library). */

export function BarChart({ labels, values, label }: { labels: string[]; values: number[]; label: string }) {
  const h = 170;
  const w = Math.max(320, labels.length * 46);
  const max = Math.max(...values, 1);
  const pad = 24;
  const step = (w - pad * 2) / labels.length;
  const bw = Math.min(26, step - 8);
  return (
    <svg viewBox={`0 0 ${w} ${h + 28}`} style={{ width: "100%", height: "auto" }} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
      <line x1={pad} y1={h} x2={w - pad / 2} y2={h} stroke="#E7E1D2" />
      {labels.map((l, i) => {
        const v = values[i];
        const bh = Math.round(((h - 30) * v) / max);
        const x = pad + 4 + i * step;
        return (
          <g key={i}>
            <title>{`${l}: £${v.toFixed(2)}`}</title>
            <rect x={x} y={h - bh} width={bw} height={Math.max(bh, 2)} rx={4} fill="#E8C46A" opacity={v / max < 0.999 ? 0.9 : 1} />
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
