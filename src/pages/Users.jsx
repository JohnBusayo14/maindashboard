// pages/Users.jsx
// ─────────────────────────────────────────────────────────────────────────────
// People › Users: every account in the app, newest first, with role, church,
// plan, Sunday School age groups and last activity. Search, filter by role or
// plan, page through, download the current filter as CSV. A row opens the
// user sheet (?user=:id): profile, sign-ins & devices, subscriptions. The
// Account activity tab lists every password reset, sign-out and edit.
// Backend: routes/adminUsers.js, routes/accounts.js, routes/adminAccountEdit.js.
// The list pages on the server, so it draws its own table in the DataTable look.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users as UsersIcon, Search, Download, ChevronLeft, ChevronRight, KeyRound, Pencil, Trash2, MoreHorizontal, History, RefreshCcw, UserRound,
} from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import Menu, { MenuItem, MenuSeparator } from '../components/ui/Menu.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { SkeletonRows } from '../components/ui/Skeleton.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { useCrumb } from '../components/ui/Breadcrumbs.jsx';
import { fmtDate, fmtDateTime, fmtNumber, timeAgo } from '../components/ui/format.js';
import UserSheet from '../components/users/UserSheet.jsx';
import ResetPasswordModal from '../components/users/ResetPasswordModal.jsx';
import { ACTION_LABEL, CAT_LABEL, ROLE_LABEL, describeEvent, planOf } from '../components/users/accountText.js';

const PAGE_SIZE = 50;
const ROLE_FILTERS = [['', 'All roles'], ['student', 'Students'], ['teacher', 'Teachers'], ['admin', 'Admins']];
const PLAN_FILTERS = [['', 'Any plan'], ['premium', 'Premium'], ['trial', 'Free trial'], ['sunday_school', 'Sunday School paid'], ['free', 'Free']];

const TABS = [{ to: '/users', end: true, label: 'All users' }, { to: '/users/activity', label: 'Account activity' }];

const csvCell = (v) => {
  const s = Array.isArray(v) ? v.join(' ') : String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export default function Users() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const query = params.get('q') || '';
  const role  = params.get('role') || '';
  const plan  = params.get('plan') || '';
  const page  = Math.max(1, Number(params.get('page')) || 1);
  const openId = Number(params.get('user')) || null;

  const [q, setQ]             = useState(query);
  const [data, setData]       = useState({ total: 0, users: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [exporting, setExporting] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  const [sheetTab, setSheetTab] = useState('profile');

  // One place that writes the URL; the page resets whenever a filter changes.
  const setParam = useCallback((changes) => {
    setParams((p) => {
      const n = new URLSearchParams(p);
      for (const [k, v] of Object.entries(changes)) { if (v === '' || v == null) n.delete(k); else n.set(k, String(v)); }
      if (!('page' in changes) && !('user' in changes)) n.delete('page');
      return n;
    }, { replace: true });
  }, [setParams]);

  // Debounce typing so every keystroke doesn't hit the server.
  useEffect(() => { setQ(query); }, [query]);
  useEffect(() => {
    if (q.trim() === query) return undefined;
    const h = setTimeout(() => setParam({ q: q.trim() }), 300);
    return () => clearTimeout(h);
  }, [q, query, setParam]);

  const qs = useCallback((p, limit) => {
    const sp = new URLSearchParams({ page: String(p), limit: String(limit) });
    if (query) sp.set('q', query);
    if (role)  sp.set('role', role);
    if (plan)  sp.set('plan', plan);
    return sp.toString();
  }, [query, role, plan]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await req(`/api/admin/users?${qs(page, PAGE_SIZE)}`);
      setData({ total: d.total || 0, users: d.users || [], summary: d.summary || null });
    } catch (e) {
      setError(e.status === 404 ? 'The server doesn’t have the users list yet. Deploy the backend first.' : (e.message || 'Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [req, qs, page]);
  useEffect(() => { load(); }, [load]);

  const open = (u, tab = 'profile') => { setSheetTab(tab); setParam({ user: u.id }); };
  const closeSheet = () => setParam({ user: '' });

  const remove = async (u) => {
    if (!(await confirm({
      title: `Delete ${u.name || u.email}?`,
      message: (
        <div className="space-y-2">
          <p>They’re signed out everywhere, and their account, profile, XP and lesson scores are removed.</p>
          <p className="text-zinc-500">Payments, Premium, Sunday School and book access are kept: if they sign up again with the same email, they get back what they paid for. Church registers (members, attendance) don’t change.</p>
        </div>
      ),
      confirmLabel: 'Delete account',
      typeToConfirm: u.email,
    }))) return;
    try {
      await req(`/api/admin/accounts/${u.id}`, 'DELETE', { confirm_email: u.email });
      toast.success(`Deleted ${u.email}.`);
      load();
    } catch (e) { toast.error(e.message || 'The account could not be deleted.'); }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = [];
      for (let p = 1; p <= 200; p++) {
        const d = await req(`/api/admin/users?${qs(p, 200)}`);
        all.push(...(d.users || []));
        if (all.length >= (d.total || 0) || !(d.users || []).length) break;
      }
      const head = ['Name', 'Email', 'Phone', 'Role', 'Church', 'Joined', 'Last active', 'Plan', 'Plan expires', 'Sunday School age groups', 'XP'];
      const lines = all.map((u) => [
        u.name, u.email, u.phone, u.role, u.church_name, fmtDate(u.created_at), u.last_active ? fmtDate(u.last_active) : 'Never',
        planOf(u)?.label || 'Free', u.plan_expiry ? fmtDate(u.plan_expiry) : '',
        (u.ss_categories || []).map((c) => CAT_LABEL[c] || c), u.xp,
      ].map(csvCell).join(','));
      const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `gospelar-users-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success(`Downloaded ${all.length.toLocaleString()} users.`);
    } catch (e) {
      toast.error(e.message || 'The download failed. Try again.');
    } finally {
      setExporting(false);
    }
  };

  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const s = data.summary;
  const from = data.total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to   = Math.min(page * PAGE_SIZE, data.total);
  const filtered = !!(query || role || plan);
  const selectCls = 'input h-8 w-auto py-0 text-[13px]';

  return (
    <Page>
      <PageHeader title="Users" description="Every account in the Gospelar app. Open one to edit it, reset the password or sign it out."
        actions={(
          <button type="button" onClick={exportCsv} className="btn-ghost" disabled={exporting || !data.total}>
            <Download className="h-4 w-4" /> {exporting ? 'Preparing…' : 'Download CSV'}
          </button>
        )}>
        <Tabs label="Users" tabs={TABS} />
      </PageHeader>

      <dl className="mb-5 grid grid-cols-2 rounded-lg border border-zinc-200 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-zinc-200">
        {[
          ['Total users', s?.total],
          ['New this week', s?.new_7d],
          ['Students', s?.students],
          ['Teachers', s?.teachers],
          ['Premium', s?.premium],
          ['Sunday School paid', s?.sunday_school],
        ].map(([label, value]) => (
          <div key={label} className="px-4 py-3">
            <dt className="text-[12px] text-zinc-500">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular text-ink">
              {value == null ? <span className="inline-block h-5 w-10 animate-pulse rounded bg-zinc-100" aria-label="Loading" /> : fmtNumber(value)}
            </dd>
          </div>
        ))}
      </dl>

      <div className="overflow-hidden rounded-lg border border-zinc-200">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-surface px-3 py-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <label htmlFor="users-q" className="sr-only">Search users</label>
            <input id="users-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone, church…"
              className="input h-8 pl-8 text-[13px]" autoComplete="off" spellCheck={false} />
          </div>
          <label htmlFor="users-role" className="sr-only">Role</label>
          <select id="users-role" className={selectCls} value={role} onChange={(e) => setParam({ role: e.target.value })}>
            {ROLE_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <label htmlFor="users-plan" className="sr-only">Plan</label>
          <select id="users-plan" className={selectCls} value={plan} onChange={(e) => setParam({ plan: e.target.value })}>
            {PLAN_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {filtered && (
            <button type="button" className="btn-soft btn-sm" onClick={() => { setQ(''); setParam({ q: '', role: '', plan: '' }); }}>Clear filters</button>
          )}
          <span className="ml-auto text-[13px] tabular text-zinc-500" aria-live="polite">
            {data.total ? `${fmtNumber(data.total)} user${data.total === 1 ? '' : 's'}` : ''}
          </span>
        </div>

        {loading && !data.users.length ? <SkeletonRows rows={8} cols={5} />
          : error ? <EmptyState tone="error" title="The users could not be loaded" description={error}
              action={<button type="button" className="btn-ghost btn-sm" onClick={load}><RefreshCcw className="h-3.5 w-3.5" /> Try again</button>} />
          : !data.users.length ? (
            <EmptyState icon={UsersIcon} title={filtered ? 'No users match' : 'No users yet'}
              description={filtered ? 'Check the spelling, or clear the filters.' : 'People appear here when they sign up in the app.'} />
          ) : (
            <div className={`relative overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
              <table className="w-full text-[13px]" aria-label="Users" aria-busy={loading || undefined}>
                <thead>
                  <tr className="border-b border-zinc-200 bg-surface text-left text-[12px] font-medium text-zinc-500">
                    <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">User</th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium sm:px-4 md:table-cell">Role</th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium sm:px-4 lg:table-cell">Church</th>
                    <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">Plan</th>
                    <th scope="col" className="hidden px-3 py-2.5 whitespace-nowrap font-medium sm:px-4 xl:table-cell">Sunday School</th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium sm:px-4 2xl:table-cell">Joined</th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium sm:px-4 md:table-cell">Last active</th>
                    <th scope="col" className="w-10 px-1 sm:px-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {data.users.map((u) => {
                    const p = planOf(u);
                    const label = u.name || u.email;
                    const sub = [u.name ? u.email : null, u.phone].filter(Boolean).join(', ');
                    return (
                      <tr key={u.id} className={`cursor-pointer ${openId === u.id ? 'bg-brand-50' : 'hover:bg-zinc-50'}`}
                        onClick={(e) => { if (!e.target.closest('button,a,input,select,[role=menu]')) open(u); }}>
                        <td className="max-w-[230px] px-3 py-2.5 sm:max-w-[320px] sm:px-4">
                          <div className="flex items-center gap-2.5">
                            {u.photo_path ? (
                              <img src={api + u.photo_path} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-zinc-200" />
                            ) : (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-base" aria-hidden="true">{u.avatar_emoji || '👤'}</span>
                            )}
                            <div className="min-w-0">
                              <button type="button" onClick={() => open(u)} className="block max-w-full truncate text-left font-medium text-ink hover:underline">{label}</button>
                              {sub && <div className="truncate text-[12px] text-zinc-500">{sub}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-2.5 sm:px-4 md:table-cell">
                          <span className="text-zinc-700">{ROLE_LABEL[u.role] || u.role}</span>
                          {u.approval_status !== 'approved' && (
                            <StatusBadge status={u.approval_status} className="ml-1.5">{u.approval_status === 'pending' ? 'Pending' : 'Rejected'}</StatusBadge>
                          )}
                        </td>
                        <td className="hidden max-w-[200px] truncate px-3 py-2.5 text-zinc-600 sm:px-4 lg:table-cell">{u.church_name || <span className="text-zinc-400">None</span>}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 sm:px-4">
                          {p ? (
                            <div>
                              <StatusBadge tone={p.tone}>{p.label}</StatusBadge>
                              {u.plan_expiry && <div className="mt-0.5 text-[12px] text-zinc-500">Until {fmtDate(u.plan_expiry)}</div>}
                            </div>
                          ) : <span className="text-zinc-500">Free</span>}
                        </td>
                        <td className="hidden px-3 py-2.5 text-zinc-600 sm:px-4 xl:table-cell">
                          {(u.ss_categories || []).length ? u.ss_categories.map((c) => CAT_LABEL[c] || c).join(', ') : <span className="text-zinc-400">None</span>}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-2.5 tabular text-zinc-600 sm:px-4 2xl:table-cell">{fmtDate(u.created_at)}</td>
                        <td className="hidden whitespace-nowrap px-3 py-2.5 text-zinc-600 sm:px-4 md:table-cell">
                          {u.last_active ? timeAgo(u.last_active) : <span className="text-zinc-400">Never</span>}
                          {u.devices > 0 && <div className="text-[12px] text-zinc-500">{u.devices} device{u.devices > 1 ? 's' : ''}</div>}
                        </td>
                        <td className="px-1 py-2 text-right sm:px-3">
                          <Menu label={`Actions for ${u.email}`} width="w-48" trigger={(tp) => (
                            <button {...tp} className="btn-icon" aria-label={`Actions for ${u.email}`}><MoreHorizontal className="h-4 w-4" /></button>
                          )}>
                            <MenuItem icon={UserRound} onSelect={() => open(u)}>Open</MenuItem>
                            <MenuItem icon={KeyRound} onSelect={() => setResetFor(u)}>Reset password</MenuItem>
                            <MenuItem icon={Pencil} onSelect={() => open(u, 'profile')}>Edit profile</MenuItem>
                            <MenuSeparator />
                            <MenuItem icon={Trash2} danger onSelect={() => remove(u)}>Delete account</MenuItem>
                          </Menu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

        {data.total > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 border-t border-zinc-200 px-4 py-2.5 text-[13px] text-zinc-500">
            <span className="tabular">{fmtNumber(from)}–{fmtNumber(to)} of {fmtNumber(data.total)}</span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn-ghost btn-sm" disabled={page <= 1 || loading} onClick={() => setParam({ page: page - 1 })} aria-label="Previous page"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <span className="tabular px-2">Page {page} of {pages}</span>
              <button type="button" className="btn-ghost btn-sm" disabled={page >= pages || loading} onClick={() => setParam({ page: page + 1 })} aria-label="Next page"><ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        )}
      </div>

      {openId && (
        <UserSheet key={openId} id={openId} api={api} req={req} toast={toast} startTab={sheetTab} onClose={closeSheet} onChanged={load} />
      )}
      {resetFor && (
        <ResetPasswordModal account={resetFor} req={req} toast={toast} onClose={() => setResetFor(null)} onDone={load} />
      )}
    </Page>
  );
}

// ── Account activity ─────────────────────────────────────────────────────────
export function UsersActivity() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  useCrumb('Account activity');

  const load = useCallback(() => {
    setEvents(null); setError('');
    req('/api/admin/accounts-activity?limit=100')
      .then((d) => setEvents(d.events || []))
      .catch((e) => setError(e.message || 'Check the connection and try again.'));
  }, [req]);
  useEffect(() => { load(); }, [load]);

  return (
    <Page>
      <PageHeader title="Users" description="Every password reset, sign-out and account edit made from the dashboards, newest first.">
        <Tabs label="Users" tabs={TABS} />
      </PageHeader>
      <div className="overflow-hidden rounded-lg border border-zinc-200">
        {error ? (
          <EmptyState tone="error" title="The activity could not be loaded" description={error}
            action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
        ) : !events ? <SkeletonRows rows={6} cols={4} /> : events.length === 0 ? (
          <EmptyState icon={History} title="No account actions yet" description="Password resets, sign-outs and edits are listed here." />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-[13px]" aria-label="Account activity">
              <thead>
                <tr className="border-b border-zinc-200 bg-surface text-left text-[12px] font-medium text-zinc-500">
                  <th scope="col" className="px-4 py-2.5 font-medium">When</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Action</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Account</th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {events.map((e, i) => (
                  <tr key={i} className="align-top">
                    <td className="whitespace-nowrap px-4 py-2.5 text-zinc-600"><time dateTime={e.created_at}>{fmtDateTime(e.created_at)}</time></td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-ink">{ACTION_LABEL[e.action] || e.action}</div>
                      {describeEvent(e) && <div className="text-[12px] text-zinc-500">{describeEvent(e)}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-700">{e.user_email}</td>
                    <td className="hidden px-4 py-2.5 text-zinc-600 md:table-cell">{e.actor || 'admin'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Page>
  );
}
