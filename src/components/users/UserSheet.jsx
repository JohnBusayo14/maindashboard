// UserSheet — one person in one place: their profile (edit it), how they sign
// in (devices, password reset, sign-outs, admin history) and what they've paid
// for. Opened from People › Users with ?user=:id.
// Backend: GET/PATCH/DELETE /api/admin/accounts/:id (routes/accounts.js,
// routes/adminAccountEdit.js) and GET /api/admin/users (routes/adminUsers.js).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  KeyRound, LogOut, MoreHorizontal, Smartphone, Trash2, TriangleAlert, X, History, CreditCard,
} from 'lucide-react';
import Drawer from '../ui/Drawer.jsx';
import Tabs from '../ui/Tabs.jsx';
import Menu, { MenuItem, MenuSeparator } from '../ui/Menu.jsx';
import StatusBadge from '../ui/StatusBadge.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { SkeletonLines } from '../ui/Skeleton.jsx';
import { useConfirm } from '../ui/ConfirmDialog.jsx';
import { fmtDate, fmtDateTime, fmtNumber, timeAgo } from '../ui/format.js';
import ResetPasswordModal from './ResetPasswordModal.jsx';
import {
  ACTION_LABEL, CAT_LABEL, METHOD_LABEL, ROLE_LABEL, describeEvent, deviceName, planOf, tempPassword,
} from './accountText.js';
import { CATEGORIES } from '../../constants.js';

const ROLES = [
  ['student', 'Student', 'Uses the app to study.'],
  ['teacher', 'Teacher', 'Runs classes and marks for a church.'],
  ['admin', 'Admin', 'Full access inside the app. Give this only to staff.'],
];
const STATUSES = [['approved', 'Approved'], ['pending', 'Waiting for approval'], ['rejected', 'Rejected']];

const formOf = (a) => ({
  full_name: a.display_name || a.full_name || '',
  email: a.email || '',
  phone: a.phone || '',
  role: a.role || 'student',
  approval_status: a.approval_status || 'approved',
  church_id: a.church_id == null ? '' : String(a.church_id),
});

export default function UserSheet({ id, api, req, toast, onClose, onChanged, startTab = 'profile' }) {
  const confirm = useConfirm();
  const [data, setData]         = useState(null);   // { account, devices, history }
  const [row, setRow]           = useState(null);   // the /api/admin/users row: plan, XP, photo
  const [churches, setChurches] = useState(null);
  const [error, setError]       = useState('');
  const [tab, setTab]           = useState(startTab);
  const [form, setForm]         = useState(null);
  const [errors, setErrors]     = useState({});
  const [saving, setSaving]     = useState(false);
  const [busy, setBusy]         = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async ({ keepForm = false } = {}) => {
    setError('');
    try {
      const d = await req(`/api/admin/accounts/${id}`);
      setData(d);
      if (!keepForm) setForm(formOf(d.account));
      // The list row carries plan, Sunday School, XP and photo.
      req(`/api/admin/users?q=${encodeURIComponent(d.account.email)}&limit=20`)
        .then((r) => setRow((r.users || []).find((u) => u.id === d.account.id) || null))
        .catch(() => setRow(null));
    } catch (e) {
      setError(e.status === 404 ? 'This account no longer exists.' : (e.message || 'The account could not be loaded.'));
    }
  }, [req, id]);

  useEffect(() => { setData(null); setRow(null); setTab(startTab); load(); }, [load, startTab]);
  useEffect(() => {
    req('/api/admin/churches').then((cs) => setChurches(Array.isArray(cs) ? cs : [])).catch(() => setChurches([]));
  }, [req]);

  const a = data?.account;

  // Only send what changed.
  const changes = useMemo(() => {
    if (!a || !form) return {};
    const was = formOf(a);
    const out = {};
    for (const k of Object.keys(was)) {
      const now = typeof form[k] === 'string' ? form[k].trim() : form[k];
      if (k === 'email' ? now.toLowerCase() !== was.email.toLowerCase() : now !== was[k]) {
        out[k] = k === 'church_id' ? (now === '' ? null : Number(now)) : now;
      }
    }
    return out;
  }, [a, form]);
  const dirty = Object.keys(changes).length > 0;

  const close = async () => {
    if (dirty && !(await confirm({
      title: 'Discard your changes?', message: 'The profile edits you made haven’t been saved.',
      confirmLabel: 'Discard changes', cancelLabel: 'Keep editing', irreversible: false,
    }))) return;
    onClose();
  };

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => { const { [k]: _drop, ...rest } = x; return rest; });
  };

  const save = async (e) => {
    e?.preventDefault();
    if (!dirty) return;
    setSaving(true);
    try {
      const r = await req(`/api/admin/accounts/${id}`, 'PATCH', changes);
      toast.success(r.changed?.includes('email')
        ? `Saved. The email is now ${r.account.email}; they were signed out and must sign in with it.`
        : 'Profile saved.');
      await load();
      onChanged?.();
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      else if (err.field) setErrors({ [err.field]: err.message });
      toast.error(err.message || 'The profile could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const signOutAll = async () => {
    if (!(await confirm({
      title: `Sign ${a.display_name || a.email} out everywhere?`,
      message: `They’re signed out on ${data.devices.length} device${data.devices.length === 1 ? '' : 's'} and need to sign in again. Their password doesn’t change.`,
      confirmLabel: 'Sign out everywhere', irreversible: false,
    }))) return;
    setBusy(true);
    try {
      const r = await req(`/api/admin/accounts/${id}/sign-out-all`, 'POST');
      toast.success(`Signed out on ${r.signed_out_devices} device${r.signed_out_devices === 1 ? '' : 's'}.`);
      await load({ keepForm: true }); onChanged?.();
    } catch (e) { toast.error(e.message || 'They could not be signed out.'); }
    finally { setBusy(false); }
  };

  const signOutOne = async (d) => {
    setBusy(true);
    try {
      await req(`/api/admin/accounts/${id}/sessions/${d.sid}/revoke`, 'POST');
      toast.success(`${deviceName(d.device_label)} signed out.`);
      await load({ keepForm: true }); onChanged?.();
    } catch (e) { toast.error(e.message || 'That device could not be signed out.'); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    const email = a.email;
    if (!(await confirm({
      title: `Delete ${a.display_name || email}?`,
      message: (
        <div className="space-y-2">
          <p>They’re signed out everywhere, and their account, profile, XP and lesson scores are removed.</p>
          <p className="text-zinc-500">Payments, Premium, Sunday School and book access are kept: if they sign up again with the same email, they get back what they paid for. Church registers (members, attendance) don’t change.</p>
        </div>
      ),
      confirmLabel: 'Delete account',
      typeToConfirm: email,
    }))) return;
    try {
      await req(`/api/admin/accounts/${id}`, 'DELETE', { confirm_email: email });
      toast.success(`Deleted ${email}.`);
      onChanged?.();
      onClose();
    } catch (e) {
      toast.error(e.message || 'The account could not be deleted.');
    }
  };

  const name = a ? (a.display_name || a.email) : 'User';
  const plan = planOf(row);
  const tp = a && tempPassword(a.temp_password_expires_at);

  const footer = !a ? null : tab === 'profile' ? (
    <>
      {dirty && <button type="button" className="btn-ghost" onClick={() => { setForm(formOf(a)); setErrors({}); }}>Undo changes</button>}
      <button type="submit" form="user-profile-form" className="btn-primary" disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
    </>
  ) : tab === 'access' ? (
    <>
      <button type="button" className="btn-ghost" onClick={signOutAll} disabled={busy || !data.devices.length}>
        <LogOut className="h-4 w-4" /> Sign out everywhere
      </button>
      <button type="button" className="btn-primary" onClick={() => setResetting(true)}>
        <KeyRound className="h-4 w-4" /> Reset password
      </button>
    </>
  ) : (
    <Link to={a ? `/subscribers?q=${encodeURIComponent(a.email)}` : '/subscribers'} className="btn-ghost"><CreditCard className="h-4 w-4" /> Open Subscribers</Link>
  );

  return (
    <>
      <Drawer open onClose={close} width="lg" title={name} sub={a && a.display_name ? a.email : undefined} footer={footer}
        headerExtra={a && (
          <Menu label={`More actions for ${a.email}`} width="w-52" trigger={(p) => (
            <button {...p} className="btn-icon" aria-label={`More actions for ${a.email}`}><MoreHorizontal className="h-4 w-4" /></button>
          )}>
            <MenuItem icon={KeyRound} onSelect={() => setResetting(true)}>Reset password</MenuItem>
            <MenuItem icon={LogOut} onSelect={signOutAll} disabled={!data.devices.length} hint={data.devices.length ? null : 'No devices'}>Sign out everywhere</MenuItem>
            <MenuSeparator />
            <MenuItem icon={Trash2} danger onSelect={remove}>Delete account</MenuItem>
          </Menu>
        )}>
        {error ? (
          <EmptyState tone="error" title="The account could not be loaded" description={error}
            action={<button type="button" className="btn-ghost btn-sm" onClick={() => load()}>Try again</button>} />
        ) : !a || !form ? <SkeletonLines lines={8} /> : (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Avatar api={api} row={row} />
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <StatusBadge tone={a.role === 'admin' ? 'info' : 'neutral'} dot={false}>{ROLE_LABEL[a.role] || 'Student'}</StatusBadge>
                {a.approval_status !== 'approved' && <StatusBadge status={a.approval_status}>{a.approval_status === 'pending' ? 'Waiting for approval' : 'Rejected'}</StatusBadge>}
                {plan && <StatusBadge tone={plan.tone}>{plan.label}</StatusBadge>}
                {tp && <StatusBadge tone={tp.tone}>{tp.label}</StatusBadge>}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-zinc-200 p-3 text-[13px] sm:grid-cols-4">
              <Fact label="Joined">{fmtDate(a.created_at)}</Fact>
              <Fact label="Last active">{row?.last_active ? timeAgo(row.last_active) : data.devices.length ? timeAgo(data.devices[0].last_used_at || data.devices[0].created_at) : 'Never'}</Fact>
              <Fact label="Lifetime XP"><span className="tabular">{row ? fmtNumber(row.xp) : '—'}</span></Fact>
              <Fact label="Church">{a.church_name || '—'}</Fact>
            </dl>

            <Tabs label="User details" value={tab} onChange={setTab} tabs={[
              { id: 'profile', label: 'Profile' },
              { id: 'access', label: 'Sign-ins & devices', count: data.devices.length },
              { id: 'plan', label: 'Subscriptions' },
            ]} />

            {tab === 'profile' && (
              <ProfileForm form={form} set={set} errors={errors} save={save} changes={changes} account={a} churches={churches} />
            )}
            {tab === 'access' && (
              <AccessPanel data={data} busy={busy} onSignOut={signOutOne} tp={tp} />
            )}
            {tab === 'plan' && <PlanPanel row={row} plan={plan} />}
          </div>
        )}
      </Drawer>
      {resetting && a && (
        <ResetPasswordModal account={a} req={req} toast={toast} onClose={() => setResetting(false)}
          onDone={() => { load({ keepForm: true }); onChanged?.(); }} />
      )}
    </>
  );
}

function Avatar({ api, row }) {
  if (row?.photo_path) {
    return <img src={api + row.photo_path} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-zinc-200" />;
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-lg" aria-hidden="true">
      {row?.avatar_emoji || '👤'}
    </span>
  );
}

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-zinc-500">{label}</dt>
      <dd className="mt-0.5 truncate font-medium text-ink">{children}</dd>
    </div>
  );
}

function ProfileForm({ form, set, errors, save, changes, account, churches }) {
  const field = (k, label, props = {}) => (
    <div className={props.wide ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={`us-${k}`}>{label}</label>
      <input id={`us-${k}`} className={`input ${errors[k] ? 'border-red-400' : ''}`} value={form[k]} onChange={set(k)}
        type={props.type || 'text'} inputMode={props.inputMode} autoComplete="off" spellCheck={props.type === 'email' ? false : undefined}
        aria-invalid={!!errors[k] || undefined} aria-describedby={errors[k] || props.hint ? `us-${k}-hint` : undefined} />
      {errors[k] ? <p id={`us-${k}-hint`} className="mt-1.5 text-[12px] text-red-600" role="alert">{errors[k]}</p>
        : props.hint ? <p id={`us-${k}-hint`} className="mt-1.5 text-[12px] text-zinc-500">{props.hint}</p> : null}
    </div>
  );
  const emailChanging = 'email' in changes;
  const list = churches || [];
  const churchMissing = form.church_id && churches && !list.some((c) => String(c.id) === form.church_id);

  return (
    <form id="user-profile-form" onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {field('full_name', 'Name', { hint: 'Shown in the app and on the leaderboard.' })}
      {field('phone', 'Phone', { inputMode: 'tel', type: 'tel' })}
      {field('email', 'Email (used to sign in)', { type: 'email', wide: true })}
      {emailChanging && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800 sm:col-span-2">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Their profile, scores, purchases, Sunday School and book access, and class records move to the new email.
            They’re signed out on every device and sign in again with <span className="font-medium">{form.email.trim().toLowerCase()}</span> and
            the same password. Make sure the new address is really theirs.
          </span>
        </div>
      )}

      <div>
        <label className="label" htmlFor="us-role">Role</label>
        <select id="us-role" className="input" value={form.role} onChange={set('role')} aria-describedby="us-role-hint">
          {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <p id="us-role-hint" className={`mt-1.5 text-[12px] ${form.role === 'admin' ? 'font-medium text-amber-700' : 'text-zinc-500'}`}>
          {ROLES.find(([v]) => v === form.role)?.[2]}
        </p>
      </div>
      <div>
        <label className="label" htmlFor="us-status">Approval</label>
        <select id="us-status" className="input" value={form.approval_status} onChange={set('approval_status')} aria-describedby="us-status-hint">
          {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <p id="us-status-hint" className="mt-1.5 text-[12px] text-zinc-500">Teachers wait for approval before they can sign in.</p>
      </div>

      <div className="sm:col-span-2">
        <label className="label" htmlFor="us-church">Church</label>
        <select id="us-church" className={`input ${errors.church_id ? 'border-red-400' : ''}`} value={form.church_id} onChange={set('church_id')}
          disabled={!churches} aria-describedby="us-church-hint">
          <option value="">{churches ? 'No church' : 'Loading churches…'}</option>
          {(churchMissing || (!churches && form.church_id)) && <option value={form.church_id}>{account.church_name || `Church #${form.church_id}`}</option>}
          {list.map((c) => <option key={c.id} value={String(c.id)}>{c.name}{c.location ? `, ${c.location}` : ''}</option>)}
        </select>
        {errors.church_id
          ? <p id="us-church-hint" className="mt-1.5 text-[12px] text-red-600" role="alert">{errors.church_id}</p>
          : <p id="us-church-hint" className="mt-1.5 text-[12px] text-zinc-500">That church’s dashboard can then reset this account’s password.</p>}
      </div>
    </form>
  );
}

function AccessPanel({ data, busy, onSignOut, tp }) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="us-pw">
        <h3 id="us-pw" className="mb-1 text-sm font-semibold text-ink">Password</h3>
        <p className="text-[13px] text-zinc-600">
          {tp ? (tp.tone === 'warning' ? 'A temporary password from a reset is in use. It stops working if they don’t change it in time.' : 'A temporary password from a reset has expired. Reset it again if they still can’t sign in.')
            : 'Set by the user. Reset it when they’ve forgotten it and contact you.'}
        </p>
      </section>

      <section aria-labelledby="us-devices">
        <h3 id="us-devices" className="mb-2 text-sm font-semibold text-ink">Signed-in devices</h3>
        {data.devices.length === 0 ? (
          <EmptyState compact icon={Smartphone} title="Not signed in anywhere" description="Devices appear here when they sign in to the app." />
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
            {data.devices.map((d) => (
              <li key={d.sid} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <Smartphone className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-ink">{deviceName(d.device_label)}</div>
                  <div className="text-[12px] text-zinc-500">
                    {METHOD_LABEL[d.provider] || d.provider || 'Password'}. Signed in {timeAgo(d.created_at)}
                    {d.last_used_at && `, last used ${timeAgo(d.last_used_at)}`}
                  </div>
                </div>
                <button type="button" onClick={() => onSignOut(d)} disabled={busy} className="btn-icon hover:text-red-600"
                  aria-label={`Sign out ${deviceName(d.device_label)}`} title="Sign this device out">
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="us-history">
        <h3 id="us-history" className="mb-2 text-sm font-semibold text-ink">Admin history</h3>
        {data.history.length === 0 ? (
          <EmptyState compact icon={History} title="No admin actions yet" description="Password resets, sign-outs and edits are listed here." />
        ) : (
          <ol className="space-y-3">
            {data.history.map((e, i) => (
              <li key={i} className="text-[13px]">
                <div><span className="font-medium text-ink">{ACTION_LABEL[e.action] || e.action}</span>
                  <span className="text-zinc-500"> by {e.actor || 'admin'}, <time dateTime={e.created_at}>{fmtDateTime(e.created_at)}</time></span></div>
                {describeEvent(e) && <div className="text-[12px] text-zinc-500">{describeEvent(e)}</div>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function PlanPanel({ row, plan }) {
  if (!row) return <SkeletonLines lines={4} />;
  const cats = row.ss_categories || [];
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="us-plan">
        <h3 id="us-plan" className="mb-2 text-sm font-semibold text-ink">App plan</h3>
        <div className="rounded-lg border border-zinc-200 p-3 text-sm">
          <div>
            <div className="font-medium text-ink">{plan ? plan.label : 'Free'}</div>
            <div className="text-[12px] text-zinc-500">
              {plan ? (row.plan_expiry ? `Until ${fmtDate(row.plan_expiry)}` : 'No end date') : 'Sees ads. Nothing bought yet.'}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="us-ss">
        <h3 id="us-ss" className="mb-2 text-sm font-semibold text-ink">Sunday School age groups</h3>
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
          {CATEGORIES.map((c) => {
            const has = cats.includes(c.id);
            return (
              <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <div>
                  <div className="font-medium text-ink">{CAT_LABEL[c.id]}</div>
                  <div className="text-[12px] text-zinc-500">{c.range}</div>
                </div>
                {has ? <StatusBadge tone="success">Has access</StatusBadge>
                  : <span className="text-[13px] text-zinc-500">Not bought</span>}
              </li>
            );
          })}
        </ul>
        {cats.length > 0 && row.ss_until && <p className="mt-1.5 text-[12px] text-zinc-500">The last of these ends on {fmtDate(row.ss_until)}.</p>}
      </section>
      <p className="text-[12px] text-zinc-500">To give or take away access, use Money › Subscribers.</p>
    </div>
  );
}
