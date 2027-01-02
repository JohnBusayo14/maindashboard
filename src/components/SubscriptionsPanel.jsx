import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

// Subscriptions at a glance, from /api/admin/insights/engagement (same rules as
// the Subscribers page): how many people hold each product now, and how many
// new people started something over time. Premium only removes ads; classes
// and books are separate products.

const WINDOWS = [
  { days: 30, label: '30 days', step: 'day' },
  { days: 90, label: '90 days', step: 'week' },
  { days: 365, label: '12 months', step: 'week' },
];
const GROUPS = [
  { title: 'Premium and trial', match: (p) => p === 'premium' || p === 'trial' },
  { title: 'Sunday School', match: (p) => p.startsWith('ss_') },
  { title: 'Books', match: (p) => p.startsWith('book_') },
];
const BAR = '#2563EB';          // one hue: these bars compare size, not identity
const fmt = (n) => Number(n || 0).toLocaleString('en-NG');
const dayKey = (d) => d.toISOString().slice(0, 10);
const shortDate = (d) => d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

// Every day (or week, starting Monday) in the window, zero where nobody started.
function series(rows, days, step) {
  const by = new Map(rows.map((r) => [String(r.day).slice(0, 10), Number(r.signups) || 0]));
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(end); d.setUTCDate(end.getUTCDate() - i);
    const n = by.get(dayKey(d)) || 0;
    if (step === 'day') { out.push({ start: d, end: d, n }); continue; }
    const monday = new Date(d); monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const last = out[out.length - 1];
    if (last && dayKey(last.start) === dayKey(monday)) { last.n += n; last.end = d; }
    else out.push({ start: monday < new Date(end.getTime() - (days - 1) * 86400000) ? d : monday, end: d, n });
  }
  return out;
}
const niceMax = (v) => {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
};

export default function SubscriptionsPanel({ req }) {
  const [win, setWin] = useState(WINDOWS[0]);
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');     // loading | ready | old | error

  const load = useCallback(async () => {
    setState('loading');
    try {
      const d = await req(`/api/admin/insights/engagement?days=${win.days}`);
      setData(d);
      setState(d?.totals?.active_premium === undefined ? 'old' : 'ready');
    } catch {
      setState('error');
    }
  }, [req, win.days]);
  useEffect(() => { load(); }, [load]);

  const products = data?.subsByCategory || [];
  const maxActive = Math.max(1, ...products.map((p) => Number(p.active) || 0));
  const points = useMemo(() => series(data?.signupsDaily || [], win.days, win.step), [data, win]);
  const started = points.reduce((s, p) => s + p.n, 0);
  const t = data?.totals || {};

  return (
    <section className="mt-6 card p-5" aria-labelledby="subs-panel-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="subs-panel-title" className="text-base font-semibold tracking-tight text-ink">Subscriptions</h2>
          <p className="mt-0.5 text-[13px] text-zinc-500">
            {state === 'ready'
              ? `${fmt(t.active_subscribers)} people hold something now · ${fmt(t.active_premium)} Premium (no ads) · ${fmt(t.active_class_holders)} with a class · ${fmt(t.active_book_holders)} with a book`
              : 'Each product is counted on its own. Premium only removes ads.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg bg-zinc-100 p-0.5" role="group" aria-label="Time range">
            {WINDOWS.map((w) => (
              <button key={w.days} onClick={() => setWin(w)} aria-pressed={win.days === w.days}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${win.days === w.days ? 'bg-white text-ink shadow-sm' : 'text-zinc-500 hover:text-ink'}`}>
                {w.label}
              </button>
            ))}
          </div>
          <Link to="/subscribers" className="inline-flex items-center gap-0.5 text-[13px] font-medium text-brand-600 hover:underline">
            Subscribers <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {state === 'loading' && !data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-56 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-56 animate-pulse rounded-lg bg-zinc-100" />
        </div>
      ) : state === 'error' ? (
        <div className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 ring-1 ring-red-100">
          Could not load subscription numbers.
          <button onClick={load} className="font-semibold underline">Try again</button>
        </div>
      ) : state === 'old' ? (
        <p className="rounded-lg bg-zinc-50 px-3 py-2.5 text-sm text-zinc-600">This panel needs the latest server update. Deploy the backend, then refresh.</p>
      ) : (
        <div className={`grid gap-8 lg:grid-cols-2 ${state === 'loading' ? 'opacity-60' : ''}`}>
          <ProductBars products={products} max={maxActive} />
          <StartedChart points={points} step={win.step} total={started} label={win.label} />
        </div>
      )}
    </section>
  );
}

// People holding each product now. One number per bar; "ever held" on hover.
function ProductBars({ products, max }) {
  const [tip, setTip] = useState(null);
  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold text-zinc-500">Holding each product now</h3>
      <div className="flex flex-col gap-4">
        {GROUPS.map((g) => {
          const rows = products.filter((p) => g.match(p.product));
          if (!rows.length) return null;
          return (
            <div key={g.title}>
              <div className="mb-1.5 text-[12px] font-medium text-zinc-500">{g.title}</div>
              <ul className="flex flex-col gap-1">
                {rows.map((p) => {
                  const active = Number(p.active) || 0;
                  const pct = (active / max) * 100;
                  return (
                    <li key={p.product} className="relative grid grid-cols-[9.5rem_1fr] items-center gap-3 rounded px-1 py-0.5 hover:bg-zinc-50"
                      onMouseEnter={() => setTip(p.product)} onMouseLeave={() => setTip(null)}
                      tabIndex={0} onFocus={() => setTip(p.product)} onBlur={() => setTip(null)}
                      aria-label={`${p.category}: ${fmt(active)} now, ${fmt(p.total)} ever`}>
                      <span className="truncate text-[13px] text-ink">{p.category}</span>
                      <span className="flex h-5 items-center gap-2">
                        <span className="h-3 rounded-r-[4px]" style={{ width: active ? `max(4px, calc(${pct}% - 2.5rem))` : 0, background: BAR }} />
                        <span className={`text-xs font-semibold tabular ${active ? 'text-ink' : 'text-zinc-400'}`}>{fmt(active)}</span>
                      </span>
                      {tip === p.product && (
                        <span role="tooltip" className="pointer-events-none absolute right-1 top-1/2 z-10 -translate-y-1/2 whitespace-nowrap rounded-md bg-tooltip px-2 py-1 text-[11px] text-white shadow-overlay">
                          {fmt(active)} now · {fmt(p.total)} ever held
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// New people who started Premium, a trial, a class or a book, per day or week.
function StartedChart({ points, step, total, label }) {
  const [hover, setHover] = useState(null);
  const W = 520, H = 200, L = 30, R = 6, T = 10, B = 22;
  const max = niceMax(Math.max(...points.map((p) => p.n), 0));
  const ticks = [0, max / 2, max];
  const band = (W - L - R) / Math.max(points.length, 1);
  const bw = Math.min(24, Math.max(2, band - 2));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const range = (p) => (step === 'day' || dayKey(p.start) === dayKey(p.end) ? shortDate(p.start) : `${shortDate(p.start)} – ${shortDate(p.end)}`);
  const labelEvery = Math.ceil(points.length / 6);
  const h = hover != null ? points[hover] : null;

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-xs font-semibold text-zinc-500">New subscribers {step === 'week' ? 'per week' : 'per day'}</h3>
        <span className="text-xs text-zinc-500"><b className="text-[15px] text-ink tabular">{fmt(total)}</b> in {label}</span>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
          aria-label={`New subscribers ${step === 'week' ? 'per week' : 'per day'}, ${fmt(total)} in ${label}`}
          onMouseLeave={() => setHover(null)}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-zinc-200" strokeWidth="1" />
              <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="10" className="fill-zinc-500">{fmt(v)}</text>
            </g>
          ))}
          {points.map((p, i) => {
            const x = L + i * band + (band - bw) / 2;
            const top = y(p.n);
            const hgt = H - B - top;
            const r = Math.min(4, bw / 2, hgt);
            return (
              <g key={i} onMouseEnter={() => setHover(i)}>
                <rect x={L + i * band} y={T} width={band} height={H - T - B} className={hover === i ? 'fill-zinc-100' : 'fill-transparent'} />
                {p.n > 0 && (
                  <path fill={BAR}
                    d={`M${x},${H - B} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${H - B} Z`} />
                )}
                {i % labelEvery === 0 && (
                  <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10" className="fill-zinc-500">{shortDate(p.start)}</text>
                )}
              </g>
            );
          })}
          <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="stroke-zinc-300" strokeWidth="1" />
        </svg>
        {h && (
          <div role="tooltip" className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-md bg-tooltip px-2 py-1 text-[11px] text-white shadow-overlay"
            style={{ left: `${((L + hover * band + band / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}>
            {range(h)}: <b>{fmt(h.n)}</b> new
          </div>
        )}
        {total === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-zinc-400">Nobody new in {label}</div>
        )}
      </div>
      <table className="sr-only">
        <caption>New subscribers {step === 'week' ? 'per week' : 'per day'}</caption>
        <thead><tr><th>{step === 'week' ? 'Week' : 'Day'}</th><th>New</th></tr></thead>
        <tbody>{points.map((p, i) => <tr key={i}><td>{range(p)}</td><td>{p.n}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
