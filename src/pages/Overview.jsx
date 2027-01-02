// Overview — the first page after sign-in: the numbers that matter, what
// happened lately, work waiting, and shortcuts to the common jobs.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2, CreditCard, KeyRound, Landmark, Plus, RefreshCcw, Send, ShieldCheck, UserPlus, Users,
  Inbox as InboxIcon, Activity, MonitorSmartphone, BookOpen,
} from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import SubscriptionsPanel from '../components/SubscriptionsPanel.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Skeleton, { SkeletonLines } from '../components/ui/Skeleton.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { HealthDot } from '../components/ui/ServerSwitcher.jsx';
import { hostLabel, useServerHealth } from '../components/ui/serverHealth.js';
import { usePending } from '../components/ui/pending.jsx';
import { daysLeft, fmtDate, fmtNaira, fmtNumber, timeAgo } from '../components/ui/format.js';

const holds = (p) => [
  ...(p.trial ? ['Free trial'] : []),
  ...(p.premium ? ['Premium'] : []),
  ...(p.classes || []).map((x) => `${x.label} class`),
  ...(p.books || []).map((x) => x.label),
];
const list = (parts) => (parts.length <= 1 ? parts[0] || '' : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

// One feed from four lists the server already has.
function buildActivity({ users, people, apps, transfers }) {
  const out = [];
  for (const u of users) {
    out.push({ at: u.created_at, icon: UserPlus, tone: 'text-brand-600', to: `/users?q=${encodeURIComponent(u.email)}`,
      text: <><b>{u.name || u.email}</b> created an account</> });
  }
  for (const p of people) {
    const h = holds(p);
    if (!p.changed || !h.length) continue;
    out.push({ at: p.changed, icon: CreditCard, tone: 'text-emerald-600', to: '/subscribers',
      text: <><b>{p.name || p.email}</b> now holds {list(h)}</> });
  }
  for (const a of apps) {
    if (a.approval_status === 'approved' && a.approved_at) {
      out.push({ at: a.approved_at, icon: Building2, tone: 'text-emerald-600', to: '/churches', text: <><b>{a.name}</b> was approved</> });
    } else if (a.approval_status === 'rejected' && a.rejected_at) {
      out.push({ at: a.rejected_at, icon: Building2, tone: 'text-zinc-500', to: '/approvals', text: <><b>{a.name}</b>’s application was declined</> });
    }
    if (a.created_at) {
      out.push({ at: a.created_at, icon: ShieldCheck, tone: 'text-amber-600', to: '/approvals',
        text: <><b>{a.name}</b> applied to join{a.location ? ` (${a.location})` : ''}</>,
        badge: a.approval_status === 'pending' ? 'Pending' : null });
    }
  }
  for (const t of transfers) {
    const who = <b>{t.sender_name || t.email}</b>;
    if (t.reviewed_at && (t.status === 'approved' || t.status === 'rejected')) {
      out.push({ at: t.reviewed_at, icon: Landmark, tone: t.status === 'approved' ? 'text-emerald-600' : 'text-zinc-500', to: '/bank-transfers',
        text: <>Bank transfer <code className="font-mono text-[12px]">{t.code}</code> was {t.status === 'approved' ? 'approved' : 'declined'}</> });
    }
    if (t.submitted_at) {
      out.push({ at: t.submitted_at, icon: Landmark, tone: 'text-amber-600', to: '/bank-transfers',
        text: <>{who} sent {fmtNaira(t.amount_kobo)} by bank transfer</>, badge: t.status === 'submitted' ? 'To check' : null });
    }
  }
  return out.filter((e) => e.at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 10);
}

export default function Overview() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const pending = usePending();

  const [state, setState] = useState('loading');   // loading | ready | error
  const [data, setData] = useState({ summary: null, users: [], people: [], apps: [], transfers: [] });
  const [config, setConfig] = useState(null);
  const [stamp, setStamp] = useState(0);

  const load = useCallback(async () => {
    setState((s) => (s === 'ready' ? 'ready' : 'loading'));
    const [u, s, a, t, c] = await Promise.allSettled([
      req('/api/admin/users?page=1&limit=8'),
      req('/api/admin/subscriptions'),
      req('/api/admin/church-applications?status=all'),
      req('/api/admin/bank-transfers?status=all'),
      req('/api/app-config'),
    ]);
    const ok = (r, f, d) => (r.status === 'fulfilled' ? f(r.value) : d);
    setData({
      summary: ok(u, (v) => ({ ...(v.summary || {}), total: v.total }), null),
      users: ok(u, (v) => v.users || [], []),
      people: ok(s, (v) => [...(v.people || [])].sort((x, y) => new Date(y.changed || 0) - new Date(x.changed || 0)), []),
      apps: ok(a, (v) => v.applications || [], []),
      transfers: ok(t, (v) => v.requests || [], []),
    });
    setConfig(ok(c, (v) => v, null));
    setState([u, s].every((r) => r.status === 'rejected') ? 'error' : 'ready');
    setStamp((n) => n + 1);
    pending.refresh();
  }, [req]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  const activity = useMemo(() => buildActivity(data), [data]);
  const loading = state === 'loading';
  const s = data.summary;
  const premium = data.people.filter((p) => p.premium).length;
  const c = pending.counts;
  const waiting = [
    c.applications ? `${c.applications} application${c.applications === 1 ? '' : 's'}` : null,
    c.transfers ? `${c.transfers} transfer${c.transfers === 1 ? '' : 's'}` : null,
    c.updates ? `${c.updates} profile update${c.updates === 1 ? '' : 's'}` : null,
  ].filter(Boolean);

  return (
    <Page>
      <PageHeader title="Overview" description="What is happening in Gospelar, and what is waiting for you."
        actions={
          <button type="button" onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        } />

      {state === 'error' ? (
        <div className="card">
          <EmptyState tone="error" title="Couldn’t load the overview"
            description="The server didn’t answer. Check the connection in Settings, then try again."
            action={<><button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button><Link to="/settings/connection" className="btn-ghost btn-sm">Connection settings</Link></>} />
        </div>
      ) : (
        <>
          <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi to="/users" label="Users" value={s?.total} loading={!s && loading}
              hint={s ? `${fmtNumber(s.students)} students · ${fmtNumber(s.teachers)} teachers` : null} />
            <Kpi to="/users" label="New this week" value={s?.new_7d} loading={!s && loading} hint="Accounts created in the last 7 days" />
            <Kpi to="/subscribers" label="With a subscription" value={data.people.length} loading={loading && !data.people.length}
              hint={`${fmtNumber(premium)} on Premium`} />
            <Kpi to={c.applications ? '/approvals' : c.transfers ? '/bank-transfers' : '/assemblies?tab=updates'} label="Waiting for you"
              value={pending.total} loading={c.applications === undefined}
              hint={waiting.length ? waiting.join(' · ') : 'All caught up'} attention={pending.total > 0} />
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <section aria-labelledby="activity-title" className="card min-w-0 lg:col-span-2">
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
                <h2 id="activity-title" className="text-base font-semibold tracking-tight text-ink">Recent activity</h2>
                <span className="text-[12px] text-zinc-500">Latest 10</span>
              </div>
              {loading && !activity.length ? (
                <div className="p-5"><SkeletonLines lines={6} /></div>
              ) : !activity.length ? (
                <EmptyState icon={Activity} title="Nothing yet" compact
                  description="New accounts, subscriptions, church applications and bank transfers will show here." />
              ) : (
                <ol className="divide-y divide-zinc-200" key={stamp}>
                  {activity.map((e, i) => (
                    <li key={i}>
                      <Link to={e.to} className="flex items-center gap-3 px-5 py-3 hover:bg-zinc-50 focus-visible:bg-zinc-50">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-surface ${e.tone}`} aria-hidden="true">
                          <e.icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1 text-[13px] text-zinc-700 [&_b]:font-medium [&_b]:text-ink">{e.text}</span>
                        {e.badge && <StatusBadge tone="warning" className="hidden sm:inline-flex">{e.badge}</StatusBadge>}
                        <time dateTime={new Date(e.at).toISOString()} title={new Date(e.at).toLocaleString('en-NG')}
                          className="shrink-0 text-[12px] text-zinc-500">{timeAgo(e.at)}</time>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <div className="flex min-w-0 flex-col gap-6">
              <QuickActions />
              <SystemStatus api={api} config={config} />
            </div>
          </div>

          <SubscriptionsPanel req={req} />

          <RecentSubscribers people={data.people} loading={loading && !data.people.length} />
        </>
      )}
    </Page>
  );
}

function Kpi({ to, label, value, hint, loading, attention }) {
  return (
    <Link to={to} className="card group block p-4 transition-colors hover:border-zinc-300 focus-visible:border-brand-500">
      <div className="flex items-center gap-2 text-[13px] font-medium text-zinc-500">
        {label}
        {attention && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden="true" />}
      </div>
      <div className="tabular mt-2 text-[28px] font-semibold leading-none tracking-tight text-ink">
        {loading ? <Skeleton className="h-7 w-14" /> : fmtNumber(value)}
      </div>
      <div className="mt-2 truncate text-[12px] text-zinc-500">{loading ? '\u00a0' : hint}</div>
    </Link>
  );
}

const ACTIONS = [
  { to: '/library?new=1',  icon: Plus,     label: 'Create a book' },
  { to: '/notifications',  icon: Send,     label: 'Send a notification' },
  { to: '/subscribers',    icon: KeyRound, label: 'Grant access' },
  { to: '/churches',       icon: Building2, label: 'Add a church' },
  { to: '/sunday-school/lessons', icon: BookOpen, label: 'Edit Sunday School lessons' },
];

function QuickActions() {
  return (
    <section aria-labelledby="quick-title" className="card">
      <h2 id="quick-title" className="border-b border-zinc-200 px-5 py-3.5 text-base font-semibold tracking-tight text-ink">Quick actions</h2>
      <ul className="p-2">
        {ACTIONS.map((a) => (
          <li key={a.to}>
            <Link to={a.to} className="flex h-9 items-center gap-3 rounded-md px-3 text-[13px] font-medium text-zinc-700 hover:bg-zinc-100 hover:text-ink">
              <a.icon className="h-4 w-4 text-zinc-500" aria-hidden="true" />{a.label}
            </Link>
          </li>
        ))}
      </ul>
      <p className="border-t border-zinc-200 px-5 py-2.5 text-[12px] text-zinc-500">
        Anything else: press <kbd className="kbd">{/Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl'}</kbd> <kbd className="kbd">K</kbd>
      </p>
    </section>
  );
}

function SystemStatus({ api, config }) {
  const { hosts, active } = useServerHealth(api);
  const a = hosts.find((h) => h.url === active) || hosts[0];
  const rows = [
    { icon: Activity, label: 'API server', value: <span className="flex min-w-0 items-center gap-2"><HealthDot ok={a?.ok} /><span className="truncate font-mono text-[12px]">{hostLabel(active)}</span></span>,
      badge: <span className={`tabular shrink-0 text-[12px] ${a?.ok === false ? 'font-medium text-red-600' : 'text-zinc-500'}`}>{a?.ok == null ? 'Checking' : a.ok ? `${a.ms} ms` : 'Not answering'}</span>, to: '/settings/connection' },
    { icon: MonitorSmartphone, label: 'App updates', value: config ? (config.force_ota !== false ? 'Installed straight away' : 'Applied on next open') : '—', to: '/settings/general' },
    { icon: Users, label: 'Sunday School', value: config ? (config.sunday_school_premium ? 'Paid for new users' : 'Free for everyone') : '—', to: '/settings/general' },
  ];
  return (
    <section aria-labelledby="status-title" className="card">
      <h2 id="status-title" className="border-b border-zinc-200 px-5 py-3.5 text-base font-semibold tracking-tight text-ink">System</h2>
      <ul className="divide-y divide-zinc-200">
        {rows.map((r) => (
          <li key={r.label}>
            <Link to={r.to} className="flex items-center gap-3 px-5 py-3 text-[13px] hover:bg-zinc-50">
              <r.icon className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
              <span className="w-[92px] shrink-0 text-zinc-500">{r.label}</span>
              <span className="min-w-0 flex-1 truncate text-ink">{r.value}</span>
              {r.badge}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecentSubscribers({ people, loading }) {
  return (
    <section aria-labelledby="recent-subs-title" className="card mt-6 overflow-hidden">
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
        <h2 id="recent-subs-title" className="text-base font-semibold tracking-tight text-ink">Recent subscribers</h2>
        <Link to="/subscribers" className="text-[13px] font-medium text-brand-600 hover:underline">All {fmtNumber(people.length)}</Link>
      </div>
      {loading ? (
        <div className="p-5"><SkeletonLines lines={4} /></div>
      ) : !people.length ? (
        <EmptyState icon={InboxIcon} title="No subscribers yet" compact
          description="People who buy Premium, a Sunday School class or a book will appear here."
          action={<Link to="/subscribers" className="btn-ghost btn-sm">Grant access</Link>} />
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-zinc-200 bg-surface text-left text-[12px] font-medium text-zinc-500">
                <th scope="col" className="px-5 py-2.5 font-medium">Person</th>
                <th scope="col" className="px-5 py-2.5 font-medium">Holds</th>
                <th scope="col" className="hidden px-5 py-2.5 font-medium sm:table-cell">Next to end</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {people.slice(0, 6).map((p) => {
                const dl = daysLeft(p.next_end);
                return (
                  <tr key={p.email} className="hover:bg-zinc-50">
                    <td className="px-5 py-2.5">
                      <div className="font-medium text-ink">{p.name || p.email}</div>
                      {p.name && <div className="text-[12px] text-zinc-500">{p.email}</div>}
                    </td>
                    <td className="px-5 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {p.trial && <StatusBadge tone="warning" dot={false}>Free trial</StatusBadge>}
                        {p.premium && <StatusBadge tone="info" dot={false}>Premium</StatusBadge>}
                        {(p.classes || []).map((x) => <StatusBadge key={x.group} tone="neutral" dot={false}>{x.label} class</StatusBadge>)}
                        {(p.books || []).map((x) => <StatusBadge key={x.id} tone="neutral" dot={false}>{x.label}</StatusBadge>)}
                      </div>
                    </td>
                    <td className="tabular hidden whitespace-nowrap px-5 py-2.5 text-zinc-500 sm:table-cell">
                      {fmtDate(p.next_end)}
                      {dl != null && <span className={dl <= 14 ? 'text-amber-700' : ''}> · {dl} days</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
