/* Inline SVG charts ported from the admin design reference (no chart library). */

export function BarChart({ labels, values, label }: { labels: string[]; values: number[]; label: string }) {
  const h = 250;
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

export function Donut({ segments, unit = ["order", "orders"], title = "Orders by status" }: { segments: { label: string; value: number }[]; unit?: [string, string]; title?: string }) {
  const sum = segments.reduce((a, s) => a + s.value, 0);
  const total = sum || 1;
  const size = 160, stroke = 20, R = (size - stroke) / 2, C = 2 * Math.PI * R;
  const GAP = segments.filter((s) => s.value > 0).length > 1 ? 3 : 0; // a hairline of space between segments
  let offset = 0;
  const arcs = segments.map((sg, i) => {
    const len = (sg.value / total) * C;
    const dash = Math.max(len - GAP, 0);
    const el =
      sg.value > 0 ? (
        <circle
          key={sg.label}
          cx={size / 2}
          cy={size / 2}
          r={R}
          fill="none"
          stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${C - dash}`}
          strokeDashoffset={-offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        >
          <title>{`${sg.label}: ${sg.value}`}</title>
        </circle>
      ) : null;
    offset += len;
    return el;
  });
  return (
    <div className="donut">
      <div className="donut-chart">
        <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${title}, ${sum} in total`}>
          <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="#EFE9D8" strokeWidth={stroke} />
          {arcs}
        </svg>
        <div className="donut-total">
          <b>{sum}</b>
          <span>{sum === 1 ? unit[0] : unit[1]}</span>
        </div>
      </div>
      <div className="donut-legend">
        {segments.map((sg, i) => (
          <div className="donut-row" key={sg.label}>
            <span className="sw" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <span className="grow">{sg.label}</span>
            <b>{sg.value}</b>
            <span className="pct">{sum ? Math.round((sg.value / sum) * 100) : 0}%</span>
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
