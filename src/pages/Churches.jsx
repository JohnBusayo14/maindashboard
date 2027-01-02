// pages/Churches.jsx
// ─────────────────────────────────────────────────────────────────────────────
// People › Churches: every approved church. Each has an invite code (teachers
// use it to join) and an admin token (the church admin signs in to the church
// dashboard with it). Create one by hand, edit its name, place or admin email,
// show its admin token, or delete it (type the name to confirm). Applications
// that are still waiting are on Approvals.
// Backend: routes/churches.js (GET/POST/PUT/DELETE /api/admin/churches).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/Modal.jsx';
import Sheet from '../components/ui/Sheet.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import CopyField from '../components/ui/CopyField.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { fmtDate, fmtNumber } from '../components/ui/format.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Churches() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [editing, setEditing] = useState(null);   // 'new' | church row
  const [keys, setKeys]       = useState(null);   // { name, invite_code, admin_token, isNew }

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await req('/api/admin/churches');
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.status === 404 ? 'The server doesn’t have the churches list. Deploy the backend first.' : (e.message || 'Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const showToken = async (c) => {
    try {
      const list = await req('/api/admin/churches?include=token');
      const row = list.find((r) => r.id === c.id);
      if (!row?.admin_token) { toast.error('The token could not be found. Refresh the page and try again.'); return; }
      setKeys({ name: c.name, invite_code: c.invite_code, admin_token: row.admin_token });
    } catch (e) { toast.error(e.message || 'The token could not be loaded.'); }
  };

  const remove = async (c) => {
    let preview = null;
    try { preview = (await req(`/api/admin/churches/${c.id}`, 'DELETE'))?.preview || null; }
    catch (e) { toast.error(e.message || 'The church could not be checked before deleting.'); return; }
    if (!(await confirm({
      title: `Delete ${c.name}?`,
      message: (
        <div className="space-y-2">
          <p>Its church dashboard goes with it: branches, staff, families, members, worker assignments, certificates, social accounts and posts, the activity log and the church profile.</p>
          <p className="text-zinc-500">
            App accounts, classes, attendance and marks stay but are no longer linked to a church
            {preview ? ` (${preview.teachers} teacher${preview.teachers === 1 ? '' : 's'}, ${preview.classes} class${preview.classes === 1 ? '' : 'es'} linked now)` : ''}.
          </p>
        </div>
      ),
      confirmLabel: 'Delete church',
      typeToConfirm: c.name,
    }))) return;
    try {
      await req(`/api/admin/churches/${c.id}?confirm=1`, 'DELETE');
      toast.success(`Deleted ${c.name}.`);
      load();
    } catch (e) { toast.error(e.message || 'The church could not be deleted.'); }
  };

  const columns = [
    { id: 'name', header: 'Church', sortValue: (c) => c.name, cell: (c) => (
      <div className="min-w-0">
        <button type="button" onClick={() => setEditing(c)} className="max-w-full truncate text-left font-medium text-ink hover:underline">{c.name}</button>
        <div className="truncate text-[12px] text-zinc-500">{[c.location, c.admin_email].filter(Boolean).join(', ')}</div>
      </div>
    ) },
    { id: 'code', header: 'Invite code', hideBelow: 'md', cell: (c) => <CopyField value={c.invite_code} label={`Invite code for ${c.name}`} size="sm" className="w-36" /> },
    { id: 'teachers', header: 'Teachers', align: 'right', hideBelow: 'sm', sortValue: (c) => Number(c.teachers || 0), cell: (c) => <span className="tabular">{fmtNumber(c.teachers)}</span> },
    { id: 'classes', header: 'Classes', align: 'right', hideBelow: 'lg', sortValue: (c) => Number(c.classes || 0), cell: (c) => <span className="tabular">{fmtNumber(c.classes)}</span> },
    { id: 'created', header: 'Created', hideBelow: 'lg', sortValue: (c) => c.created_at, cell: (c) => <span className="whitespace-nowrap tabular text-zinc-600">{fmtDate(c.created_at)}</span> },
  ];

  return (
    <Page>
      <PageHeader title="Churches"
        description={<>Each church has an invite code for its teachers and an admin token for its church dashboard. Applications waiting for a decision are on <Link to="/approvals" className="font-medium text-brand-700 hover:underline">Approvals</Link>.</>}
        actions={<button type="button" onClick={() => setEditing('new')} className="btn-primary"><Plus className="h-4 w-4" /> Add church</button>} />

      <DataTable label="Churches" columns={columns} rows={rows} loading={loading} error={error} onRetry={load}
        searchText={(c) => `${c.name} ${c.location || ''} ${c.admin_email || ''} ${c.invite_code || ''}`} searchPlaceholder="Search name, place, email or code"
        storageKey="churches" initialSort={{ id: 'created', dir: 'desc' }}
        onRowClick={(c) => setEditing(c)} rowLabel={(c) => c.name}
        rowActions={(c) => [
          { label: 'Edit', icon: Pencil, onSelect: () => setEditing(c) },
          { label: 'Show admin token', icon: KeyRound, onSelect: () => showToken(c) },
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(c) },
        ]}
        empty={{ icon: Building2, title: 'No churches yet', description: 'Approve an application, or add a church yourself.',
          action: <button type="button" onClick={() => setEditing('new')} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> Add church</button> }} />

      {editing && (
        <ChurchForm initial={editing === 'new' ? null : editing} req={req} toast={toast} onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null); load();
            if (isNew) setKeys({ name: saved.name, invite_code: saved.invite_code, admin_token: saved.admin_token, isNew: true });
          }} />
      )}
      {keys && <KeysModal keys={keys} onClose={() => setKeys(null)} />}
    </Page>
  );
}

function ChurchForm({ initial, req, toast, onClose, onSaved }) {
  const isNew = !initial;
  const [form, setForm] = useState({ name: initial?.name || '', location: initial?.location || '', admin_email: initial?.admin_email || '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })); };

  const save = async (e) => {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = 'Enter the church’s name.';
    if (!form.admin_email.trim()) err.admin_email = 'Enter the church admin’s email.';
    else if (!EMAIL.test(form.admin_email.trim())) err.admin_email = 'Enter an email address like pastor@church.org.';
    if (Object.keys(err).length) { setErrors(err); return; }
    setSaving(true);
    const body = { name: form.name.trim(), location: form.location.trim() || null, admin_email: form.admin_email.trim().toLowerCase() };
    try {
      const saved = isNew
        ? await req('/api/admin/churches', 'POST', body)
        : await req(`/api/admin/churches/${initial.id}`, 'PUT', { ...body, location: body.location || '' });
      toast.success(isNew ? `${saved.name} added.` : 'Church saved.');
      onSaved(saved, isNew);
    } catch (e2) {
      toast.error(e2.message || 'The church could not be saved.');
    } finally { setSaving(false); }
  };

  const field = (k, label, props = {}) => (
    <div>
      <label htmlFor={`ch-${k}`} className="label">{label}</label>
      <input id={`ch-${k}`} className={`input ${errors[k] ? 'border-red-400' : ''}`} value={form[k]} onChange={set(k)} autoComplete="off"
        aria-invalid={!!errors[k] || undefined} aria-describedby={errors[k] || props.hint ? `ch-${k}-hint` : undefined} {...props.input} />
      {errors[k] ? <p id={`ch-${k}-hint`} className="mt-1.5 text-[12px] text-red-600" role="alert">{errors[k]}</p>
        : props.hint ? <p id={`ch-${k}-hint`} className="mt-1.5 text-[12px] text-zinc-500">{props.hint}</p> : null}
    </div>
  );

  return (
    <Sheet open size="md" onClose={onClose} title={isNew ? 'Add church' : `Edit ${initial.name}`}
      sub={isNew ? 'An invite code and an admin token are created for it.' : 'The invite code and admin token don’t change here.'}
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form="church-form" disabled={saving} className="btn-primary">{saving ? 'Saving…' : isNew ? 'Add church' : 'Save changes'}</button>
        </>
      )}>
      <form id="church-form" onSubmit={save} className="flex flex-col gap-4" noValidate>
        {field('name', 'Church name', { input: { placeholder: 'GOFAMINT Grace Assembly' } })}
        {field('location', 'Location', { hint: 'Optional. A city or area.', input: { placeholder: 'Ibadan' } })}
        {field('admin_email', 'Admin email', { hint: 'The church admin’s own address.', input: { type: 'email', spellCheck: false, placeholder: 'pastor@church.org' } })}
        {!isNew && (
          <div>
            <div className="label">Invite code</div>
            <CopyField value={initial.invite_code} label="Invite code" />
          </div>
        )}
      </form>
    </Sheet>
  );
}

function KeysModal({ keys, onClose }) {
  return (
    <Modal open onClose={onClose} size="md" title={keys.isNew ? `${keys.name} is ready` : `Sign-in keys for ${keys.name}`}
      sub="Share the invite code with teachers and the admin token with the church admin only."
      footer={<button type="button" onClick={onClose} className="btn-primary" data-autofocus>Done</button>}>
      <div className="flex flex-col gap-5">
        <div>
          <div className="label">Invite code</div>
          <CopyField value={keys.invite_code} label="Invite code" />
          <p className="mt-1.5 text-[12px] text-zinc-500">Teachers enter it when they sign up, to join this church.</p>
        </div>
        <div>
          <div className="label">Admin token</div>
          <CopyField value={keys.admin_token} label="Admin token" masked />
          <p className="mt-1.5 text-[12px] text-zinc-500">
            {keys.isNew ? 'A church added here has no password: its admin opens the church dashboard with this token. ' : ''}
            Treat it like a password. Anyone with it can open this church’s dashboard.
          </p>
        </div>
      </div>
    </Modal>
  );
}
