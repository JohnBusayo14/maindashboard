import { useCallback, useEffect, useMemo, useState } from 'react';
import { Library, BookOpen, CreditCard, Trophy, ArrowUpRight, RefreshCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import SubscriptionsPanel from '../components/SubscriptionsPanel.jsx';

const CAT_META = {
  adult:        { label: 'Adult Class',        color: '#7C3AED' },
  youth:        { label: 'Youth Class',        color: '#1A56DB' },
  intermediate: { label: 'Intermediate Class', color: '#10B981' },
  children:     { label: "Children's Class",   color: '#F97316' },
};

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const daysLeft = (exp) => {
  if (!exp) return null;
  return Math.ceil((new Date(exp) - new Date()) / 86400000);
};

export default function Dashboard() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);

  const [loading, setLoading]   = useState(true);
  const [units, setUnits]       = useState([]);
  const [lessons, setLessons]   = useState([]);
  const [subs, setSubs]         = useState([]);
  const [board, setBoard]       = useState([]);
  const [error, setError]       = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Pull units across all 4 categories, then lessons under each unit.
      const cats = ['adult', 'youth', 'intermediate', 'children'];
      const unitsByCat = await Promise.all(
        cats.map((c) => req(`/api/units?category=${c}`).catch(() => [])),
      );
      const allUnits = unitsByCat.flat();
      setUnits(allUnits);

      const lessonChunks = await Promise.all(
        allUnits.map((u) => req(`/api/units/${u.id}/lessons`).catch(() => [])),
      );
      setLessons(lessonChunks.flat());

      const [subsRes, lbRes] = await Promise.all([
        // Each person with what they hold (Premium, classes, books, each on its own).
        req('/api/admin/subscriptions').catch(() => ({ people: [] })),
        req('/api/leaderboard?limit=50').catch(() => []),
      ]);
      setSubs([...(subsRes.people || [])].sort((a, b) => new Date(b.changed || 0) - new Date(a.changed || 0)));
      setBoard(Array.isArray(lbRes) ? lbRes : []);
    } catch (e) {
      setError(e.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [req]);

  useEffect(() => { load(); }, [load]);

  // The list only holds people with something live.
  const premiumCount = subs.filter((p) => p.premium).length;

  const unitsByCat = useMemo(() => {
    const m = {};
    units.forEach((u) => {
      const c = u.category_id || 'adult';
      (m[c] ||= []).push(u);
    });
    return m;
  }, [units]);

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      {/* Page heading */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Overview</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Dashboard</h1>
        </div>
        <button onClick={load} className="btn-ghost" disabled={loading}>
          <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stat row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={Library}
          label="Units"
          value={units.length}
          accent="text-violet-600"
          loading={loading}
        />
        <Stat
          icon={BookOpen}
          label="Lessons"
          value={lessons.length}
          accent="text-brand-600"
          loading={loading}
        />
        <Stat
          icon={CreditCard}
          label="Subscribers"
          value={subs.length}
          hint={`${premiumCount} on Premium (no ads)`}
          accent="text-emerald-600"
          loading={loading}
        />
        <Stat
          icon={Trophy}
          label="Learners on leaderboard"
          value={board.length}
          accent="text-amber-600"
          loading={loading}
        />
      </div>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700 ring-1 ring-red-100">
          {error}
        </div>
      )}

      <AppUpdatesCard req={req} />
      <SundaySchoolPremiumCard req={req} />

      {/* Two-column body */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Units by category */}
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Units by category</h2>
            <span className="text-xs text-zinc-500">{units.length} total</span>
          </div>

          {loading ? (
            <Skeleton lines={6} />
          ) : units.length === 0 ? (
            <Empty icon="📚" text="No units yet" />
          ) : (
            <div className="divide-y divide-zinc-100">
              {Object.entries(unitsByCat).map(([cid, list]) => {
                const meta = CAT_META[cid] || { label: cid, color: '#64748B' };
                return (
                  <div key={cid} className="py-3 first:pt-0 last:pb-0">
                    <div
                      className="mb-2 text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {list.map((u) => (
                        <div key={u.id} className="flex items-center justify-between text-sm">
                          <span className="truncate font-medium text-ink">{u.title}</span>
                          <code className="text-[11px] text-zinc-500">{u.id}</code>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top learners */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Top learners</h2>
            <a className="text-xs font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-0.5">
              View all <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>

          {loading ? (
            <Skeleton lines={5} />
          ) : board.length === 0 ? (
            <Empty icon="🏆" text="No scores yet" />
          ) : (
            <div className="flex flex-col">
              {board.slice(0, 5).map((r, i) => (
                <div
                  key={r.email}
                  className="flex items-center gap-3 border-b border-zinc-100 py-2.5 last:border-0"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
                    {r.rank || i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold text-ink">
                      {r.display_name || r.email.split('@')[0]}
                    </div>
                    <div className="truncate text-[11px] text-zinc-500">{r.email}</div>
                  </div>
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                    ⭐ {r.total_points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SubscriptionsPanel req={req} />

      {/* Recent subscribers */}
      <div className="mt-4 card overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
          <h2 className="text-[15px] font-semibold text-ink">Recent subscribers</h2>
          <Link to="/subscribers" className="text-xs font-semibold text-brand-700 hover:underline">
            All {subs.length} →
          </Link>
        </div>
        {loading ? (
          <div className="p-5"><Skeleton lines={5} /></div>
        ) : subs.length === 0 ? (
          <div className="p-5"><Empty icon="💳" text="No subscribers yet" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-25">
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5">Person</th>
                  <th className="px-5 py-2.5">Holds</th>
                  <th className="px-5 py-2.5">Next to end</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {subs.slice(0, 8).map((p) => {
                  const held = [
                    ...(p.trial ? [{ k: 'trial', t: 'Free trial', c: 'bg-amber-50 text-amber-700' }] : []),
                    ...(p.premium ? [{ k: 'premium', t: 'Premium', c: 'bg-violet-50 text-violet-700' }] : []),
                    ...p.classes.map((x) => ({ k: 'ss_' + x.group, t: `${x.label} class`, c: 'bg-brand-50 text-brand-700' })),
                    ...p.books.map((x) => ({ k: 'book_' + x.id, t: x.label, c: 'bg-emerald-50 text-emerald-700' })),
                  ];
                  const dl = daysLeft(p.next_end);
                  return (
                    <tr key={p.email}>
                      <td className="px-5 py-2.5">
                        <div className="font-semibold text-ink">{p.name || p.email}</div>
                        {p.name && <div className="text-xs text-zinc-500">{p.email}</div>}
                      </td>
                      <td className="px-5 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {held.map((h) => (
                            <span key={h.k} className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${h.c}`}>{h.t}</span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-zinc-500">
                        {fmtDate(p.next_end)}{dl != null && <span className="text-[11px] text-zinc-400"> · {dl}d</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// Switch for the mobile app's forced over-the-air updates (backend
// routes/appConfig.js → app components/UpdateGate.jsx).
function AppUpdatesCard({ req }) {
  const [force, setForce]   = useState(null);   // null = loading / unknown
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]       = useState('');

  useEffect(() => {
    req('/api/app-config')
      .then((c) => setForce(c.force_ota !== false))
      .catch(() => setMsg('Could not read the current setting (the backend may not be deployed yet).'));
  }, [req]);

  const toggle = async () => {
    setSaving(true);
    setMsg('');
    try {
      const c = await req('/api/admin/app-config', 'PUT', { force_ota: !force });
      setForce(c.force_ota !== false);
      setMsg('Saved. Phones pick this up the next time they check for an update.');
    } catch (e) {
      setMsg(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-ink">Force mobile app updates</h2>
        <p className="mt-1 text-sm text-zinc-500">
          {force === false
            ? 'Off — new over-the-air updates download quietly and apply the next time a user reopens the app.'
            : 'On — when a new over-the-air update is published, the app shows “Updating Gospelar…”, installs it and restarts.'}
        </p>
        {msg && <p className="mt-1 text-xs font-medium text-zinc-600">{msg}</p>}
      </div>
      <button
        onClick={toggle}
        disabled={force === null || saving}
        className={force === false ? 'btn-primary shrink-0' : 'btn-ghost shrink-0'}
      >
        {saving ? 'Saving…' : force === false ? 'Turn on' : 'Turn off'}
      </button>
    </div>
  );
}

// Makes the Sunday School Manual paid for NEW accounts, one age group per
// payment, or free again (backend routes/appConfig.js → sunday_school_premium;
// turning it on stamps sunday_school_paid_since = now).
function SundaySchoolPremiumCard({ req }) {
  const [on, setOn]         = useState(null);   // null = loading / unknown
  const [since, setSince]   = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]       = useState('');

  const apply = (c) => {
    setOn(c.sunday_school_premium === true);
    setSince(c.sunday_school_paid_since || null);
  };

  useEffect(() => {
    req('/api/app-config')
      .then(apply)
      .catch(() => setMsg('Could not read the current setting (the backend may not be deployed yet).'));
  }, [req]);

  const toggle = async () => {
    const next = !on;
    if (next && !window.confirm(
      'Make Sunday School paid for new users?\n\n'
      + 'Accounts created from now on will pay for each age group (Children, Intermediate, Youth, Adult) separately. '
      + 'Everyone who already has an account keeps Sunday School free.',
    )) return;
    if (!next && !window.confirm('Make Sunday School free for everyone again? If you switch it back on later, the new-user cut-off starts again from that day.')) return;
    setSaving(true);
    setMsg('');
    try {
      apply(await req('/api/admin/app-config', 'PUT', { sunday_school_premium: next }));
      setMsg('Saved. Phones pick this up the next time the app opens or comes back to the foreground.');
    } catch (e) {
      setMsg(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const sinceLabel = since
    ? new Date(since).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })
    : null;

  return (
    <div className="mt-4 card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-ink">Sunday School is paid for new users</h2>
        <p className="mt-1 text-sm text-zinc-500">
          {on
            ? <>On — accounts created {sinceLabel ? <>after <b>{sinceLabel}</b></> : 'from now'} pay for each age group separately
                (price: <Link to="/pricing" className="font-semibold text-brand-600 hover:underline">Pricing → Sunday School</Link>).
                Older accounts keep it free. Premium does not include Sunday School.</>
            : 'Off — the Sunday School Manual is free for everyone (with ads).'}
        </p>
        {msg && <p className="mt-1 text-xs font-medium text-zinc-600">{msg}</p>}
      </div>
      <button
        onClick={toggle}
        disabled={on === null || saving}
        className={on ? 'btn-ghost shrink-0' : 'btn-primary shrink-0'}
      >
        {saving ? 'Saving…' : on ? 'Make it free' : 'Make it paid for new users'}
      </button>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint, accent = 'text-brand-600', loading }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{label}</div>
        <Icon className={`h-4 w-4 ${accent}`} />
      </div>
      <div className="mt-3 text-[28px] font-bold tracking-tight text-ink tabular">
        {loading ? <span className="inline-block h-7 w-12 animate-pulse rounded bg-zinc-100" /> : value}
      </div>
      {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
    </div>
  );
}

function Skeleton({ lines = 4 }) {
  return (
    <div className="flex flex-col gap-2.5">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-3 w-full animate-pulse rounded bg-zinc-100" />
      ))}
    </div>
  );
}

function Empty({ icon, text }) {
  return (
    <div className="py-10 text-center">
      <div className="text-3xl">{icon}</div>
      <div className="mt-2 text-sm font-medium text-zinc-500">{text}</div>
    </div>
  );
}
