// pages/BankTransfers.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Money › Bank transfers. App users send the price of what they are buying
// (Premium, a Sunday School age group or a book) to the receiving account with
// a GSP-XXXXXX code as the narration, then tap "I've made the transfer".
// Check the bank app for a matching credit, then Approve (the item is unlocked,
// and they get a receipt email and a push notification) or Reject (they are
// emailed and notified, with the reason).
// Backend: routes/bankTransfers.js (/api/admin/bank-transfers*).
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Landmark, X } from 'lucide-react';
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
import { fmtDate, fmtDateTime, fmtNaira, timeAgo } from '../components/ui/format.js';
import { BankAccountLine, BankAccountSheet } from '../components/payments/BankAccount.jsx';

const STATUSES = ['submitted', 'awaiting_transfer', 'approved', 'rejected', 'all'];
const LABEL = { submitted: 'To confirm', awaiting_transfer: 'Not sent yet', approved: 'Approved', rejected: 'Rejected', all: 'All' };
const TONE  = { submitted: 'warning', awaiting_transfer: 'neutral', approved: 'success', rejected: 'danger' };
const EMPTY = {
  submitted: ['Nothing to confirm', 'When someone taps “I’ve made the transfer” in the app, it appears here for you to check.'],
  awaiting_transfer: ['Nobody is part-way', 'People who chose bank transfer but haven’t said they’ve sent the money appear here.'],
  approved: ['No approved transfers', 'Transfers you approve appear here.'],
  rejected: ['No rejected transfers', 'Transfers you reject appear here, with the reason.'],
  all: ['No bank transfers yet', 'When someone pays by bank transfer in the app, it appears here.'],
};

// What a transfer is for, from its plan id.
const SS_LABELS = { children: 'Children', intermediate: 'Intermediate', youth: 'Youth', adult: 'Adult' };
const BOOK_NAMES = { victory_month_prayer: 'Prayer Bulletin', teacher_manual: 'Teacher’s Guide' };
const itemLabel = (planId) => {
  const id = String(planId || 'all');
  if (id.startsWith('ss_')) return `Sunday School, ${SS_LABELS[id.slice(3)] || id.slice(3)}`;
  if (id.startsWith('book_')) return BOOK_NAMES[id.slice(5)] || id.slice(5).replace(/_/g, ' ');
  return 'Premium (no ads)';
};
const isOpen = (r) => r.status === 'submitted' || r.status === 'awaiting_transfer';

export default function BankTransfers() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const pending = usePending();
  const [params, setParams] = useSearchParams();
  const status = STATUSES.includes(params.get('status')) ? params.get('status') : 'submitted';

  const [rows, setRows]         = useState([]);
  const [counts, setCounts]     = useState({});
  const [settings, setSettings] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [busyId, setBusyId]     = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [editingAccount, setEditingAccount] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await req(`/api/admin/bank-transfers?status=${status}`);
      setRows(d.requests || []);
      setCounts(d.counts || {});
      setSettings(d.settings || null);
    } catch (e) {
      setRows([]);
      setError(e.status === 404 ? 'The server doesn’t have bank transfers yet. Deploy the backend first.' : (e.message || 'Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [req, status]);
  useEffect(() => { load(); }, [load]);

  const done = () => { load(); pending.refresh?.(); };

  const approve = async (r) => {
    if (!(await confirm({
      title: `Approve ${fmtNaira(r.amount_kobo)} from ${r.sender_name || 'an unnamed sender'}?`,
      message: (
        <div className="space-y-2">
          <p>Only approve if you can see this money in the bank account, with <span className="font-mono font-medium text-ink">{r.code}</span> as the narration.</p>
          <p className="text-zinc-500">{itemLabel(r.plan_id)} opens for {r.email}, and they get a receipt by email and a notification in the app.</p>
        </div>
      ),
      confirmLabel: 'Approve transfer', danger: false,
    }))) return;
    setBusyId(r.id);
    try {
      const d = await req(`/api/admin/bank-transfers/${r.id}/approve`, 'POST');
      toast.success(`Approved. ${r.email} has ${d.item_label || itemLabel(r.plan_id)} until ${fmtDate(d.expiry_date)}.`);
      done();
    } catch (e) {
      toast.error(e.message || 'The transfer could not be approved. Try again.');
    } finally {
      setBusyId(null);
    }
  };

  const decision = (r) => (isOpen(r) ? (
    <div className="flex gap-1.5 sm:justify-end">
      <button type="button" className="btn-ghost btn-sm" onClick={() => setRejecting(r)} disabled={busyId === r.id} aria-label={`Reject ${r.code}`}>
        <X className="h-3.5 w-3.5" /> Reject
      </button>
      <button type="button" className="btn-primary btn-sm" onClick={() => approve(r)} disabled={busyId === r.id} aria-label={`Approve ${r.code}`}>
        <Check className="h-3.5 w-3.5" /> {busyId === r.id ? 'Approving…' : 'Approve'}
      </button>
    </div>
  ) : null);

  const columns = [
    { id: 'code', header: 'Code and sender', hideable: false, sortValue: (r) => r.code, cell: (r) => (
      <div className="min-w-0">
        <div className="font-mono text-[13px] font-medium text-ink">{r.code}</div>
        <div className="truncate text-[12px] text-zinc-500">{r.sender_name || 'No sender name'}</div>
        <div className="mt-1 md:hidden">
          <span className="font-medium tabular text-ink">{fmtNaira(r.amount_kobo)}</span>
          <span className="text-[12px] text-zinc-500">, {itemLabel(r.plan_id)}</span>
        </div>
        {isOpen(r) && <div className="mt-2 sm:hidden">{decision(r)}</div>}
      </div>
    ) },
    { id: 'amount', header: 'Amount', align: 'right', hideBelow: 'md', sortValue: (r) => Number(r.amount_kobo) || 0, cell: (r) => (
      <span className="whitespace-nowrap font-medium tabular text-ink">{fmtNaira(r.amount_kobo)}</span>
    ) },
    { id: 'item', header: 'For', hideBelow: 'md', sortValue: (r) => itemLabel(r.plan_id), cell: (r) => <span className="whitespace-nowrap text-zinc-700">{itemLabel(r.plan_id)}</span> },
    { id: 'email', header: 'App account', hideBelow: 'lg', sortValue: (r) => r.email, cell: (r) => <span className="block max-w-[220px] truncate text-zinc-700" title={r.email}>{r.email}</span> },
    { id: 'sent', header: 'Sent', hideBelow: 'sm', sortValue: (r) => r.submitted_at || r.created_at, cell: (r) => {
      const t = r.submitted_at || r.created_at;
      return <time dateTime={t} title={fmtDateTime(t)} className="whitespace-nowrap text-zinc-600">{timeAgo(t)}</time>;
    } },
    { id: 'status', header: 'Status', hideable: false, cell: (r) => (
      <div className="min-w-0">
        <StatusBadge tone={TONE[r.status] || 'neutral'}>{LABEL[r.status] || r.status}</StatusBadge>
        {r.status === 'rejected' && r.note && <div className="mt-0.5 max-w-[220px] truncate text-[12px] text-zinc-500" title={r.note}>{r.note}</div>}
        {r.status === 'approved' && r.reviewed_at && <div className="mt-0.5 text-[12px] text-zinc-500">{fmtDate(r.reviewed_at)}</div>}
      </div>
    ) },
    { id: 'actions', header: <span className="sr-only">Decision</span>, hideable: false, hideBelow: 'sm', align: 'right', cell: decision },
  ];

  return (
    <Page>
      <PageHeader title="Bank transfers"
        description="Check the bank app for a credit with the same amount and code, then approve. Approving opens what they bought and emails them a receipt.">
        <Tabs label="Transfer status" value={status}
          onChange={(v) => setParams(v === 'submitted' ? {} : { status: v }, { replace: true })}
          tabs={STATUSES.map((s) => ({ id: s, label: LABEL[s], count: s !== 'all' && counts[s] ? counts[s] : undefined }))} />
      </PageHeader>

      <BankAccountLine settings={settings} onEdit={() => setEditingAccount(true)} />

      <DataTable key={status} label={`${LABEL[status]} bank transfers`} columns={columns} rows={rows} loading={loading} error={error} onRetry={load}
        searchText={(r) => `${r.code} ${r.sender_name || ''} ${r.email} ${itemLabel(r.plan_id)}`}
        searchPlaceholder="Search code, sender or email" initialSort={{ id: 'sent', dir: 'desc' }} storageKey="bank-transfers"
        empty={{ icon: Landmark, title: EMPTY[status][0], description: EMPTY[status][1] }} />

      {rejecting && (
        <RejectModal transfer={rejecting} req={req} toast={toast} onClose={() => setRejecting(null)}
          onDone={() => { setRejecting(null); done(); }} />
      )}
      {editingAccount && (
        <BankAccountSheet settings={settings} req={req} toast={toast} onClose={() => setEditingAccount(false)}
          onSaved={(s) => { setSettings(s); setEditingAccount(false); }} />
      )}
    </Page>
  );
}

function RejectModal({ transfer: r, req, toast, onClose, onDone }) {
  const [reason, setReason] = useState('No matching transfer received.');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await req(`/api/admin/bank-transfers/${r.id}/reject`, 'POST', { reason: reason.trim() });
      toast.success(`Rejected ${r.code}. ${r.email} was emailed.`);
      onDone();
    } catch (err) { toast.error(err.message || 'The transfer could not be rejected. Try again.'); }
    finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} size="md" title={`Reject ${r.code}?`}
      sub={`${fmtNaira(r.amount_kobo)} for ${itemLabel(r.plan_id)}. ${r.email} gets an email and a notification in the app.`}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="bt-reject-form" className="btn-danger" disabled={busy}>{busy ? 'Rejecting…' : 'Reject transfer'}</button>
        </>
      )}>
      <form id="bt-reject-form" onSubmit={submit}>
        <label htmlFor="bt-reason" className="label">Reason</label>
        <textarea id="bt-reason" className="input min-h-[96px]" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500}
          data-autofocus aria-describedby="bt-reason-hint" />
        <p id="bt-reason-hint" className="mt-1.5 text-[12px] text-zinc-500">It’s in the email, which also asks them to reply with their receipt if they did send the money.</p>
      </form>
    </Modal>
  );
}
