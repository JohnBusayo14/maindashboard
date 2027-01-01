import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Trash2, TriangleAlert, Info } from 'lucide-react';
import Modal from './Modal.jsx';

// ─────────────────────────────────────────────────────────────────────────────
// Edit / delete an app account (main admin only). Backend:
// routes/adminAccountEdit.js — PATCH / DELETE /api/admin/accounts/:id.
// Used from Users → All users and Users → Passwords & Devices.
// ─────────────────────────────────────────────────────────────────────────────

const ROLES = [
  ['student', 'Student', 'Uses the app to study.'],
  ['teacher', 'Teacher', 'Runs classes and marks for a church.'],
  ['admin', 'Admin', 'Full access inside the app. Give this only to staff.'],
];
const STATUSES = [['approved', 'Approved'], ['pending', 'Waiting for approval'], ['rejected', 'Rejected']];

export function EditAccountModal({ id, req, toast, onClose, onDone }) {
  const [account, setAccount]   = useState(null);
  const [churches, setChurches] = useState([]);
  const [form, setForm]         = useState(null);
  const [errors, setErrors]     = useState({});
  const [saving, setSaving]     = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Load once per account: a parent re-render must not wipe half-typed edits.
  useEffect(() => {
    let live = true;
    Promise.all([
      req(`/api/admin/accounts/${id}`),
      req('/api/admin/churches').catch(() => []),
    ]).then(([d, cs]) => {
      if (!live) return;
      const a = d.account;
      setAccount(a);
      setChurches(Array.isArray(cs) ? cs : []);
      setForm({
        full_name: a.display_name || a.full_name || '',
        email: a.email || '',
        phone: a.phone || '',
        role: a.role || 'student',
        approval_status: a.approval_status || 'approved',
        church_id: a.church_id == null ? '' : String(a.church_id),
      });
    }).catch((e) => { if (live) { toast.error(e.message || 'Could not load the account.'); closeRef.current(); } });
    return () => { live = false; };
  }, [id, req, toast]);

  // Only send what changed.
  const changes = useMemo(() => {
    if (!account || !form) return {};
    const out = {};
    const was = {
      full_name: account.display_name || account.full_name || '',
      email: account.email || '',
      phone: account.phone || '',
      role: account.role || 'student',
      approval_status: account.approval_status || 'approved',
      church_id: account.church_id == null ? '' : String(account.church_id),
    };
    for (const k of Object.keys(was)) {
      const now = typeof form[k] === 'string' ? form[k].trim() : form[k];
      if (k === 'email' ? now.toLowerCase() !== was.email.toLowerCase() : now !== was[k]) {
        out[k] = k === 'church_id' ? (now === '' ? null : Number(now)) : now;
      }
    }
    return out;
  }, [account, form]);
  const dirty = Object.keys(changes).length > 0;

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
        ? `Saved. Email is now ${r.account.email}; they were signed out and must sign in with it.`
        : 'Account saved.');
      onDone?.(r.account);
      onClose();
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      else if (err.field) setErrors({ [err.field]: err.message });
      toast.error(err.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const field = (k, label, props = {}) => (
    <div className={props.wide ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={`ae-${k}`}>{label}</label>
      <input id={`ae-${k}`} className={`input ${errors[k] ? 'ring-red-300' : ''}`} value={form[k]} onChange={set(k)}
        type={props.type || 'text'} inputMode={props.inputMode} autoComplete="off" />
      {errors[k] ? <p className="mt-1 text-xs font-medium text-red-600">{errors[k]}</p>
        : props.hint ? <p className="mt-1 text-xs text-zinc-500">{props.hint}</p> : null}
    </div>
  );

  const emailChanging = 'email' in changes;
  const churchMissing = form && form.church_id && !churches.some((c) => String(c.id) === form.church_id);

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Edit account"
      sub={account ? account.email : 'Loading…'}
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form="account-edit" disabled={!dirty || saving} className="btn-primary">
            <Pencil className="h-4 w-4" />{saving ? 'Saving…' : 'Save changes'}
          </button>
        </>
      )}
    >
      {!form ? (
        <div className="flex flex-col gap-2.5">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-3 w-full animate-pulse rounded bg-zinc-100" />)}
        </div>
      ) : (
        <form id="account-edit" onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {field('full_name', 'Name', { hint: 'The name shown in the app and on the leaderboard.' })}
          {field('phone', 'Phone', { inputMode: 'tel' })}
          {field('email', 'Email (used to sign in)', { type: 'email', wide: true })}
          {emailChanging && (
            <div className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Their profile, scores, purchases, Sunday School and book access, and class records move to the new email.
                They're signed out on every device and sign in again with <b>{form.email.trim().toLowerCase()}</b> and
                the same password. Make sure the new address is really theirs.
              </span>
            </div>
          )}

          <div>
            <label className="label" htmlFor="ae-role">Role</label>
            <select id="ae-role" className="input" value={form.role} onChange={set('role')}>
              {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <p className={`mt-1 text-xs ${form.role === 'admin' ? 'font-medium text-amber-700' : 'text-zinc-500'}`}>
              {ROLES.find(([v]) => v === form.role)?.[2]}
            </p>
          </div>
          <div>
            <label className="label" htmlFor="ae-status">Approval</label>
            <select id="ae-status" className="input" value={form.approval_status} onChange={set('approval_status')}>
              {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <p className="mt-1 text-xs text-zinc-500">Teachers wait for approval before they can sign in.</p>
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="ae-church">Church</label>
            <select id="ae-church" className={`input ${errors.church_id ? 'ring-red-300' : ''}`} value={form.church_id} onChange={set('church_id')}>
              <option value="">No church</option>
              {churchMissing && <option value={form.church_id}>{account.church_name || `Church #${form.church_id}`}</option>}
              {churches.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.name}{c.location ? ` · ${c.location}` : ''}</option>
              ))}
            </select>
            {errors.church_id
              ? <p className="mt-1 text-xs font-medium text-red-600">{errors.church_id}</p>
              : <p className="mt-1 text-xs text-zinc-500">That church's dashboard can then reset this account's password.</p>}
          </div>
        </form>
      )}
    </Modal>
  );
}

export function DeleteAccountModal({ account, req, toast, onClose, onDone }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy]   = useState(false);
  const email = account.email || '';
  const match = typed.trim().toLowerCase() === email.toLowerCase();
  const name = account.name || account.display_name || email;

  const del = async (e) => {
    e?.preventDefault();
    if (!match) return;
    setBusy(true);
    try {
      await req(`/api/admin/accounts/${account.id}`, 'DELETE', { confirm_email: typed.trim() });
      toast.success(`Deleted ${email}.`);
      onDone?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not delete the account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Delete account"
      sub={name !== email ? `${name} · ${email}` : email}
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form="account-delete" disabled={!match || busy}
            className="btn bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
            <Trash2 className="h-4 w-4" />{busy ? 'Deleting…' : 'Delete for good'}
          </button>
        </>
      )}
    >
      <form id="account-delete" onSubmit={del} className="flex flex-col gap-4">
        <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>This can't be undone. They're signed out everywhere, and their account, profile, XP and lesson scores are removed.</span>
        </div>
        <div className="flex items-start gap-2 text-xs text-zinc-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
          <span>
            Payments, Premium, Sunday School and book access are kept. If they sign up again with the same email, they
            get back what they paid for. Church registers (members, attendance) aren't changed.
          </span>
        </div>
        <div>
          <label className="label" htmlFor="ad-confirm">Type <span className="normal-case text-ink">{email}</span> to confirm</label>
          <input id="ad-confirm" className="input" value={typed} onChange={(e) => setTyped(e.target.value)}
            autoComplete="off" autoFocus placeholder={email} />
        </div>
      </form>
    </Modal>
  );
}
