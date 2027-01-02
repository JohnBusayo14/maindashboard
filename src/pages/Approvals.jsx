// pages/Approvals.jsx
// ─────────────────────────────────────────────────────────────────────────────
// People › Approvals: churches that signed up on their own wait here. Approve
// emails the church admin their admin token and invite code and moves the
// church to Churches; Reject asks for a reason and emails it. A rejected
// application can still be approved later. The line at the top says whether
// those emails will go out.
// Backend: routes/churchAdmin.js (/api/admin/church-applications*).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { usePending } from '../components/ui/pending.jsx';
import { fmtDate, timeAgo } from '../components/ui/format.js';
import { MailStatusLine } from '../components/MailHealth.jsx';

const STATUSES = ['pending', 'approved', 'rejected', 'all'];
const LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', all: 'All' };
// The server's mail errors end in a full stop already.
const why = (mail) => String(mail?.error || 'unknown reason').replace(/\.+$/, '');

const EMPTY = {
  pending: ['Nothing waiting', 'New church sign-ups appear here for you to approve.'],
  approved: ['No approved applications', 'Churches you approve appear here and on Churches.'],
  rejected: ['No rejected applications', 'Applications you reject appear here, with the reason.'],
  all: ['No applications yet', 'Churches that sign up on their own appear here.'],
};

export default function Approvals() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const pending = usePending();
  const [params, setParams] = useSearchParams();
  const status = STATUSES.includes(params.get('status')) ? params.get('status') : 'pending';

  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [busy, setBusy]       = useState(null);   // id being approved
  const [rejecting, setRejecting] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await req(`/api/admin/church-applications?status=${status}`);
      setRows(data?.applications || []);
    } catch (e) {
      setRows([]);
      setError(e.status === 404 ? 'The server doesn’t have church applications. Deploy the backend first.' : (e.message || 'Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [req, status]);
  useEffect(() => { load(); }, [load]);

  const done = () => { load(); pending.refresh?.(); };

  const approve = async (c) => {
    if (!(await confirm({
      title: `Approve ${c.name}?`,
      message: `${c.admin_email} gets an email with the church’s admin token and invite code, and the church can sign in to its dashboard.`,
      confirmLabel: 'Approve church', danger: false,
    }))) return;
    setBusy(c.id);
    try {
      const d = await req(`/api/admin/church-applications/${c.id}/approve`, 'POST');
      const name = d.church?.name || c.name;
      if (d.mail?.ok) toast.success(`${name} approved. The email went to ${c.admin_email}.`);
      else toast.error(`${name} approved, but the email wasn’t sent: ${why(d.mail)}. Open Details above to check the email setup.`);
      done();
    } catch (e) { toast.error(e.message || 'The church could not be approved.'); }
    finally { setBusy(null); }
  };

  const decision = (c) => (c.approval_status === 'approved' ? null : (
    <div className="flex gap-1.5 sm:justify-end">
      {c.approval_status === 'pending' && (
        <button type="button" className="btn-ghost btn-sm" onClick={() => setRejecting(c)} disabled={busy === c.id} aria-label={`Reject ${c.name}`}>
          <X className="h-3.5 w-3.5" /> Reject
        </button>
      )}
      <button type="button" className="btn-primary btn-sm" onClick={() => approve(c)} disabled={busy === c.id} aria-label={`Approve ${c.name}`}>
        <Check className="h-3.5 w-3.5" /> {busy === c.id ? 'Approving…' : c.approval_status === 'rejected' ? 'Approve now' : 'Approve'}
      </button>
    </div>
  ));

  const columns = [
    { id: 'name', header: 'Church', sortValue: (c) => c.name, cell: (c) => (
      <div className="min-w-0">
        <div className="truncate font-medium text-ink">{c.name}</div>
        <div className="truncate text-[12px] text-zinc-500">{c.location || 'No location given'}</div>
        {c.approval_status !== 'approved' && <div className="mt-2 sm:hidden">{decision(c)}</div>}
      </div>
    ) },
    { id: 'contact', header: 'Contact', hideBelow: 'md', sortValue: (c) => c.contact_name, cell: (c) => (
      <div className="min-w-0">
        <div className="truncate text-zinc-700">{c.contact_name || <span className="text-zinc-400">No name</span>}</div>
        <div className="truncate text-[12px] text-zinc-500">{[c.admin_email, c.phone].filter(Boolean).join(', ')}</div>
      </div>
    ) },
    { id: 'sent', header: 'Sent', hideBelow: 'sm', sortValue: (c) => c.created_at, cell: (c) => (
      <time dateTime={c.created_at} title={fmtDate(c.created_at)} className="whitespace-nowrap text-zinc-600">{timeAgo(c.created_at)}</time>
    ) },
    { id: 'status', header: 'Status', hideable: false, cell: (c) => (
      <div className="min-w-0">
        <StatusBadge status={c.approval_status} />
        {c.approval_status === 'rejected' && c.rejected_reason && <div className="mt-0.5 max-w-[220px] truncate text-[12px] text-zinc-500" title={c.rejected_reason}>{c.rejected_reason}</div>}
        {c.approval_status === 'approved' && c.approved_at && <div className="mt-0.5 text-[12px] text-zinc-500">{fmtDate(c.approved_at)}</div>}
      </div>
    ) },
    { id: 'actions', header: <span className="sr-only">Decision</span>, hideable: false, hideBelow: 'sm', align: 'right', cell: decision },
  ];

  const count = pending.counts?.applications;
  return (
    <Page>
      <PageHeader title="Approvals" description="Churches that signed up on their own wait here until you approve them.">
        <Tabs label="Application status" value={status}
          onChange={(v) => setParams(v === 'pending' ? {} : { status: v }, { replace: true })}
          tabs={STATUSES.map((s) => ({ id: s, label: LABEL[s], count: s === 'pending' && count ? count : undefined }))} />
      </PageHeader>

      <MailStatusLine req={req} toast={toast} what="Approval emails" />

      <DataTable key={status} label={`${LABEL[status]} church applications`} columns={columns} rows={rows} loading={loading} error={error} onRetry={load}
        searchText={(c) => `${c.name} ${c.location || ''} ${c.contact_name || ''} ${c.admin_email || ''} ${c.phone || ''}`}
        searchPlaceholder="Search church, contact or email" initialSort={{ id: 'sent', dir: 'desc' }}
        empty={{ icon: ShieldCheck, title: EMPTY[status][0], description: EMPTY[status][1] }} />

      {rejecting && (
        <RejectModal church={rejecting} req={req} toast={toast} onClose={() => setRejecting(null)}
          onDone={() => { setRejecting(null); done(); }} />
      )}
    </Page>
  );
}

function RejectModal({ church, req, toast, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await req(`/api/admin/church-applications/${church.id}/reject`, 'POST', { reason: reason.trim() });
      if (d.mail?.ok) toast.success(`${church.name} rejected. ${church.admin_email} was emailed.`);
      else toast.error(`${church.name} rejected, but the email wasn’t sent: ${why(d.mail)}.`);
      onDone();
    } catch (err) { toast.error(err.message || 'The application could not be rejected.'); }
    finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} size="md" title={`Reject ${church.name}?`} sub={`${church.admin_email} gets an email saying so.`}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="reject-form" className="btn-danger" disabled={busy}>{busy ? 'Rejecting…' : 'Reject application'}</button>
        </>
      )}>
      <form id="reject-form" onSubmit={submit}>
        <label htmlFor="reject-reason" className="label">Reason (optional)</label>
        <textarea id="reject-reason" className="input min-h-[96px]" value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="For example: We couldn’t confirm this is a GOFAMINT assembly." data-autofocus aria-describedby="reject-hint" />
        <p id="reject-hint" className="mt-1.5 text-[12px] text-zinc-500">It’s in the email, and the church sees it when it tries to sign in. You can still approve it later.</p>
      </form>
    </Modal>
  );
}
