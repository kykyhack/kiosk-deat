// Grafik senp ak klè (style modèl "Fleet Overview" la): koub ak de liy, ba repatisyon, kat KPI.
const fmt = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ',');

/** Kat KPI: tit, ikòn, "HTG 28,215", ti badj ak tèks anba. */
export function KpiCard({ label, value, prefix = 'HTG', icon, badge, badgeTone = 'up', hint, tone }) {
  return (
    <div className={`fc-kpi ${tone ? `t-${tone}` : ''}`}>
      <div className="fc-kpi-top"><span>{label}</span>{icon && <i className="fc-kpi-icon">{icon}</i>}</div>
      <strong>{prefix && <small>{prefix}</small>}{typeof value === 'number' ? fmt(value) : value}</strong>
      {(badge || hint) && <p>{badge && <b className={`fc-badge ${badgeTone}`}>{badge}</b>}{hint}</p>}
    </div>
  );
}

/** Ti chif nan yon ranje (tankou "Fleet owners 142"). */
export function MiniStats({ items }) {
  return (
    <div className="fc-mini">
      {items.map((it) => (
        <div key={it.label}><span>{it.label}</span><strong className={it.tone ? `t-${it.tone}` : ''}>{it.value}</strong>{it.hint && <small>{it.hint}</small>}</div>
      ))}
    </div>
  );
}

function smooth(points, minY = -Infinity, maxY = Infinity) {
  const c = (v) => Math.max(minY, Math.min(maxY, v));
  if (points.length < 2) return '';
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1] || points[i];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const [x3, y3] = points[i + 2] || points[i + 1];
    const t = 0.18;
    d += ` C${x1 + (x2 - x0) * t},${c(y1 + (y2 - y0) * t)} ${x2 - (x3 - x1) * t},${c(y2 - (y3 - y1) * t)} ${x2},${y2}`;
  }
  return d;
}

/** Koub lavant: seri 1 an oranj ak koulè anba l, seri 2 an gri. */
export function AreaChart({ title, subtitle, labels, series, height = 230, emptyText = 'Pa gen done pou peryòd sa a.' }) {
  const W = 760; const H = height; const L = 46; const R = 14; const T = 14; const B = 30;
  const all = series.flatMap((s) => s.values);
  const max = Math.max(1, ...all);
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); const m = max / p; return (m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const n = Math.max(1, labels.length - 1);
  const x = (i) => L + (i / n) * (W - L - R);
  const y = (v) => T + (1 - v / nice) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => nice * f);
  const step = Math.max(1, Math.ceil(labels.length / 7));
  const empty = all.every((v) => !v);
  return (
    <section className="fc-card fc-chart">
      <header>
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <ul className="fc-legend">{series.map((s) => <li key={s.name}><i style={{ background: s.color }} />{s.name}</li>)}</ul>
      </header>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <defs>
          <linearGradient id="fc-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF5500" stopOpacity="0.16" /><stop offset="1" stopColor="#FF5500" stopOpacity="0.02" /></linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#EEF0F3" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="fc-axis">{t >= 1000 ? `${Math.round(t / 100) / 10}K` : Math.round(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % step === 0 || i === labels.length - 1) && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="fc-axis">{l}</text>)}
        {series.map((s, si) => {
          const pts = s.values.map((v, i) => [x(i), y(v)]);
          const path = smooth(pts, T, H - B);
          return (
            <g key={s.name}>
              {si === 0 && pts.length > 1 && <path d={`${path} L${pts[pts.length - 1][0]},${y(0)} L${pts[0][0]},${y(0)} Z`} fill="url(#fc-fill)" />}
              <path d={path} fill="none" stroke={s.color} strokeWidth={si === 0 ? 2.6 : 2} strokeLinecap="round" />
              {si === 0 && pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="4.5" fill="#fff" stroke={s.color} strokeWidth="2.4" />}
            </g>
          );
        })}
        {empty && <text x={W / 2} y={H / 2} textAnchor="middle" className="fc-empty">{emptyText}</text>}
      </svg>
    </section>
  );
}

/** Repatisyon: ba ak koulè + lis (non, valè, pousantaj). */
export function Breakdown({ title, aside, rows, valueFormat = fmt }) {
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  return (
    <section className="fc-card fc-break">
      <header><h2>{title}</h2>{aside && <span>{aside}</span>}</header>
      <div className="fc-bar">{rows.filter((r) => r.value > 0).map((r) => <i key={r.label} style={{ width: `${(r.value / total) * 100}%`, background: r.color }} />)}</div>
      <ul>
        {rows.map((r) => (
          <li key={r.label}>
            <span><i style={{ background: r.color }} />{r.label}{r.sub && <small>{r.sub}</small>}</span>
            <b>{valueFormat(r.value)}</b>
            <em>{((r.value / total) * 100).toFixed(1)}%</em>
          </li>
        ))}
      </ul>
    </section>
  );
}

export { fmt as fmtMoney };
