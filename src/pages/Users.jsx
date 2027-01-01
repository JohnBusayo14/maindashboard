// pages/Users.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Users → All Users: every account in the app, newest first, with role,
// church, last activity and what they've paid for (Premium, free trial,
// Sunday School age groups). Search, filter by role / plan, page through,
// download the current filter as CSV. Backend: routes/adminUsers.js.
// Password resets and device sign-outs stay on "Passwords & Devices".
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users as UsersIcon, RefreshCcw, Search, Download, ChevronLeft, ChevronRight, KeyRound, Pencil, Trash2,
} from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Badge from '../components/Badge.jsx';
import { EditAccountModal, DeleteAccountModal } from '../components/AccountEditModals.jsx';
import { CATEGORIES, CAT_PILL } from '../constants.js';

const PAGE_SIZE = 50;

const ROLE_PILL = { admin: 'red', teacher: 'violet', student: 'blue' };
const ROLE_FILTERS = [
  ['', 'All roles'], ['student', 'Students'], ['teacher', 'Teachers'], ['admin', 'Admins'],
];
const PLAN_FILTERS = [
  ['', 'Any plan'], ['premium', 'Premium'], ['trial', 'Free trial'],
  ['sunday_school', 'Sunday School paid'], ['free', 'Free'],
];

const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fmtRel = (d) => {
  if (!d) return 'Never';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60)      return 'Just now';
  if (diff < 3600)    return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400)   return `${Math.floor(diff / 3600)} hr ago`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)} d ago`;
  return fmtDate(d);
};

function planOf(u) {
  if (u.is_trial) return { variant: 'amber', label: 'Free trial' };
  if (u.plan_type === 'all') return { variant: 'violet', label: 'Premium' };
  if (u.plan_type && u.plan_type.startsWith('book_')) return { variant: 'teal', label: 'Book purchase' };
  return null;
}

const csvCell = (v) => {
  const s = Array.isArray(v) ? v.join(' ') : String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export default function Users() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [q, setQ]             = useState('');
  const [query, setQuery]     = useState('');
  const [role, setRole]       = useState('');
  const [plan, setPlan]       = useState('');
  const [page, setPage]       = useState(1);
  const [data, setData]       = useState({ total: 0, users: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [editId, setEditId]   = useState(null);
  const [deleteFor, setDeleteFor] = useState(null);

  // Debounce typing so every keystroke doesn't hit the server.
  useEffect(() => {
    const h = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 300);
    return () => clearTimeout(h);
  }, [q]);

  const qs = useCallback((p, limit) => {
    const sp = new URLSearchParams({ page: String(p), limit: String(limit) });
    if (query) sp.set('q', query);
    if (role)  sp.set('role', role);
    if (plan)  sp.set('plan', plan);
    return sp.toString();
  }, [query, role, plan]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await req(`/api/admin/users?${qs(page, PAGE_SIZE)}`);
      setData({ total: d.total || 0, users: d.users || [], summary: d.summary || null });
    } catch (e) {
      toast.error(e.status === 404
        ? 'The All Users endpoint is not on the server yet — deploy the backend first.'
        : (e.message || 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, [req, qs, page, toast]);
  useEffect(() => { load(); }, [load]);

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
      toast.success(`Downloaded ${all.length} users.`);
    } catch (e) {
      toast.error(e.message || 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const s = data.summary;
  const from = data.total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to   = Math.min(page * PAGE_SIZE, data.total);

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Users</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">All Users</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Every account in the Gospelar app. To reset a password or sign someone out, use{' '}
            <Link to="/accounts" className="font-semibold text-brand-600 hover:underline">Passwords &amp; Devices</Link>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={exportCsv} className="btn-primary" disabled={exporting || !data.total}>
            <Download className="h-4 w-4" /> {exporting ? 'Preparing…' : 'Download CSV'}
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Total users', s?.total],
          ['New this week', s?.new_7d],
          ['Students', s?.students],
          ['Teachers', s?.teachers],
          ['Premium', s?.premium],
          ['Sunday School paid', s?.sunday_school],
        ].map(([label, value]) => (
          <div key={label} className="card p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{label}</div>
            <div className="mt-1 text-xl font-bold tabular text-ink">
              {value == null ? <span className="inline-block h-5 w-10 animate-pulse rounded bg-zinc-100" /> : value.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone, church…"
            className="w-full rounded-lg ring-1 ring-zinc-200 bg-white pl-8 pr-3 py-2 text-sm placeholder:text-zinc-400 focus:ring-2 focus:ring-brand-600/40 focus:outline-none"
          />
        </div>
        <select className="input w-auto" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          {ROLE_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className="input w-auto" value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }}>
          {PLAN_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="text-xs text-zinc-500">
          {data.total ? `${from.toLocaleString()}–${to.toLocaleString()} of ${data.total.toLocaleString()}` : '0 users'}
        </span>
      </div>

      <div className="card overflow-hidden">
        {loading && !data.users.length ? (
          <div className="flex flex-col gap-2.5 p-6">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-3 w-full animate-pulse rounded bg-zinc-100" />)}
          </div>
        ) : data.users.length === 0 ? (
          <div className="py-16 text-center">
            <UsersIcon className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">No users match</div>
          </div>
        ) : (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full text-sm">
              <thead className="bg-zinc-25">
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5">User</th>
                  <th className="px-5 py-2.5">Role</th>
                  <th className="px-5 py-2.5">Church</th>
                  <th className="px-5 py-2.5">Plan</th>
                  <th className="px-5 py-2.5">Sunday School</th>
                  <th className="px-5 py-2.5 text-right">XP</th>
                  <th className="px-5 py-2.5">Joined</th>
                  <th className="px-5 py-2.5">Last active</th>
                  <th className="sticky right-0 bg-zinc-25 px-3 py-2.5 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)]"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data.users.map((u) => {
                  const p = planOf(u);
                  return (
                    <tr key={u.id} className="group hover:bg-zinc-25">
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {u.photo_path ? (
                            <img src={api + u.photo_path} alt="" loading="lazy"
                              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-zinc-200" />
                          ) : (
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-base">
                              {u.avatar_emoji || '👤'}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-ink">{u.name || '—'}</div>
                            <div className="truncate text-[11px] text-zinc-500">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-2.5">
                        <Badge variant={ROLE_PILL[u.role] || 'zinc'}>{u.role}</Badge>
                        {u.approval_status !== 'approved' && (
                          <Badge variant="amber" className="ml-1">{u.approval_status}</Badge>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-zinc-600">{u.church_name || '—'}</td>
                      <td className="px-5 py-2.5">
                        {p ? (
                          <div>
                            <Badge variant={p.variant}>{p.label}</Badge>
                            {u.plan_expiry && <div className="mt-0.5 text-[11px] text-zinc-500">until {fmtDate(u.plan_expiry)}</div>}
                          </div>
                        ) : <span className="text-zinc-400">Free</span>}
                      </td>
                      <td className="px-5 py-2.5">
                        {(u.ss_categories || []).length ? (
                          <div className="flex flex-wrap gap-1">
                            {u.ss_categories.map((c) => (
                              <Badge key={c} variant={CAT_PILL[c] || 'zinc'}>{CAT_LABEL[c] || c}</Badge>
                            ))}
                          </div>
                        ) : <span className="text-zinc-400">—</span>}
                      </td>
                      <td className="px-5 py-2.5 text-right tabular text-zinc-600">{Number(u.xp || 0).toLocaleString()}</td>
                      <td className="px-5 py-2.5 tabular text-zinc-500">{fmtDate(u.created_at)}</td>
                      <td className="px-5 py-2.5 text-zinc-500">
                        {fmtRel(u.last_active)}
                        {u.devices > 0 && <span className="text-[11px] text-zinc-400"> · {u.devices} device{u.devices > 1 ? 's' : ''}</span>}
                      </td>
                      <td className="sticky right-0 bg-white px-3 py-2.5 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] group-hover:bg-zinc-25">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setEditId(u.id)} title={`Edit ${u.email}`} aria-label={`Edit ${u.email}`}
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-brand-600/40">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button onClick={() => setDeleteFor(u)} title={`Delete ${u.email}`} aria-label={`Delete ${u.email}`}
                            className="rounded-md p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-400/40">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editId && <EditAccountModal id={editId} req={req} toast={toast} onClose={() => setEditId(null)} onDone={load} />}
      {deleteFor && <DeleteAccountModal account={deleteFor} req={req} toast={toast} onClose={() => setDeleteFor(null)} onDone={load} />}

      {/* Pager */}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <Link to="/accounts" className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-ink">
            <KeyRound className="h-3.5 w-3.5" /> Reset a password
          </Link>
          <div className="flex items-center gap-2">
            <button className="btn-ghost text-xs" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <span className="text-xs text-zinc-500 tabular">Page {page} of {pages}</span>
            <button className="btn-ghost text-xs" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
