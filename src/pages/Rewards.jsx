// pages/Rewards.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Engagement › Rewards: what players can buy with their XP in the app. Create
// a reward (for example "₦500 MTN airtime" for 5,000 XP), load the voucher
// codes you bought, and the app hands one unused code to each player who
// redeems. Tabs: Rewards | Redeemed (?tab=redeemed).
// Backend: routes/rewards.js. Accounts must be 3 days old to redeem; game XP
// is capped at 60 a day (routes/games.js). Deleting a reward that was ever
// redeemed hides it instead; its unused codes go with a real delete.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Gift, Pencil, Plus, Ticket, Trash2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import Sheet from '../components/ui/Sheet.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Switch, { SwitchRow } from '../components/ui/Switch.jsx';
import CopyField from '../components/ui/CopyField.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { fmtDateTime, fmtNumber, timeAgo } from '../components/ui/format.js';

// Cash payouts are built but switched off (backend: REWARDS_CASH_ENABLED=1). Flip this when you turn them on.
const CASH_ENABLED = false;
const EMPTY = { title: '', value_label: '', xp_cost: '', description: '', emoji: '🎁', per_user_limit: '', active: true, kind: 'voucher' };

export default function Rewards() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'redeemed' ? 'redeemed' : 'items';

  const [items, setItems]     = useState([]);
  const [redeems, setRedeems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [edit, setEdit]       = useState(null);     // an item, or EMPTY for a new one
  const [codesFor, setCodesFor] = useState(null);
  const [proc, setProc]       = useState(null);     // { r, status }: settling a cash request
  const [busyId, setBusyId]   = useState(null);
  const pendingCash = redeems.filter((r) => r.kind === 'cash' && r.status === 'pending').length;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [a, b] = await Promise.all([req('/api/admin/rewards'), req('/api/admin/rewards/redemptions?limit=200')]);
      setItems(a.items || []);
      setRedeems(b.redemptions || []);
    } catch (e) {
      setError(e.message || 'Check the connection and try again.');
    } finally { setLoading(false); }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const remove = async (it) => {
    const used = Number(it.redeemed) > 0;
    if (!(await confirm({
      title: `Delete ${it.title}?`,
      message: used
        ? `It has been redeemed ${fmtNumber(it.redeemed)} time${Number(it.redeemed) === 1 ? '' : 's'}, so it will be hidden from the app instead, and the record of who redeemed it stays.`
        : `${it.kind === 'cash' ? 'It' : `It and its ${fmtNumber(it.stock)} unused code${Number(it.stock) === 1 ? '' : 's'}`} will be deleted.`,
      confirmLabel: used ? 'Hide reward' : 'Delete reward',
      irreversible: !used,
    }))) return;
    try {
      const r = await req(`/api/admin/rewards/${it.id}`, 'DELETE');
      toast.success(r.hidden ? `${it.title} was redeemed before, so it was hidden instead.` : `${it.title} deleted.`);
      load();
    } catch (e) { toast.error(e.message || 'The reward could not be deleted. Try again.'); }
  };

  const toggle = async (it, on) => {
    setBusyId(it.id);
    try {
      await req(`/api/admin/rewards/${it.id}`, 'PUT', { active: on });
      toast.success(on ? `${it.title} is shown in the app.` : `${it.title} is hidden from the app.`);
      load();
    } catch (e) { toast.error(e.message || 'The reward could not be changed. Try again.'); }
    finally { setBusyId(null); }
  };

  const itemColumns = [
    { id: 'title', header: 'Reward', hideable: false, sortValue: (it) => it.title, cell: (it) => (
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="text-lg leading-6" aria-hidden="true">{it.emoji || '🎁'}</span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-medium text-ink">{it.title}</span>
            {it.kind === 'cash' && <StatusBadge tone="warning" dot={false}>Cash</StatusBadge>}
          </div>
          <div className="truncate text-[12px] text-zinc-500">
            {[it.value_label, it.per_user_limit ? `up to ${it.per_user_limit} per person` : ''].filter(Boolean).join(', ') || 'No value shown'}
          </div>
        </div>
      </div>
    ) },
    { id: 'xp', header: 'XP price', align: 'right', sortValue: (it) => Number(it.xp_cost), cell: (it) => <span className="font-medium tabular text-ink">{fmtNumber(it.xp_cost)}</span> },
    { id: 'stock', header: 'Codes left', align: 'right', hideBelow: 'sm', sortValue: (it) => (it.kind === 'cash' ? null : Number(it.stock)), cell: (it) => (
      it.kind === 'cash' ? <span className="text-zinc-400">—</span>
        : Number(it.stock) === 0 ? <StatusBadge tone="danger">None left</StatusBadge>
          : <span className={`tabular ${Number(it.stock) < 5 ? 'font-medium text-amber-700' : 'text-zinc-700'}`} title={Number(it.stock) < 5 ? 'Running low: add more codes' : undefined}>{fmtNumber(it.stock)}</span>
    ) },
    { id: 'redeemed', header: 'Redeemed', align: 'right', hideBelow: 'md', sortValue: (it) => Number(it.redeemed), cell: (it) => <span className="tabular text-zinc-700">{fmtNumber(it.redeemed)}</span> },
    { id: 'active', header: 'In the app', hideable: false, sortValue: (it) => (it.active ? 0 : 1), cell: (it) => (
      <Switch size="sm" on={!!it.active} busy={busyId === it.id} onChange={(v) => toggle(it, v)}
        label={`Show ${it.title} in the app`} />
    ) },
  ];

  const redeemColumns = [
    { id: 'when', header: 'When', sortValue: (r) => r.created_at, cell: (r) => (
      <time dateTime={r.created_at} title={fmtDateTime(r.created_at)} className="whitespace-nowrap text-zinc-600">{timeAgo(r.created_at)}</time>
    ) },
    { id: 'player', header: 'Player', hideable: false, sortValue: (r) => r.email, cell: (r) => (
      <div className="min-w-0 max-w-[220px]">
        <div className="truncate text-ink" title={r.email}>{r.email}</div>
        <div className="truncate text-[12px] text-zinc-500 md:hidden">{r.title}</div>
      </div>
    ) },
    { id: 'reward', header: 'Reward', hideBelow: 'md', sortValue: (r) => r.title, cell: (r) => (
      <div className="min-w-0">
        <div className="truncate text-zinc-700">{r.title}</div>
        <div className="text-[12px] tabular text-zinc-500">{[r.value_label, `${fmtNumber(r.xp_cost)} XP`].filter(Boolean).join(', ')}</div>
      </div>
    ) },
    { id: 'code', header: 'Code or bank details', hideBelow: 'lg', cell: (r) => (r.kind === 'cash' ? (
      <div className="text-[12px] leading-relaxed text-zinc-700">
        <div className="font-medium text-ink">{r.account_name}</div>
        <div><span className="font-mono">{r.account_number}</span>, {r.bank_name}</div>
        {r.paid_ref && <div className="text-zinc-500">Reference: {r.paid_ref}</div>}
        {r.admin_note && <div className="text-zinc-500">Note: {r.admin_note}</div>}
      </div>
    ) : r.code ? <CopyField value={r.code} size="sm" label={`Voucher code for ${r.email}`} className="max-w-[220px]" /> : <span className="text-zinc-400">—</span>) },
    { id: 'status', header: 'Status', hideable: false, sortValue: (r) => r.status, cell: (r) => (
      <div className="min-w-0">
        {r.kind === 'cash'
          ? <StatusBadge tone={r.status === 'paid' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}>{r.status === 'pending' ? 'To pay' : r.status === 'paid' ? 'Paid' : 'Rejected'}</StatusBadge>
          : <StatusBadge tone="neutral">Code given</StatusBadge>}
        {r.processed_at && <div className="mt-0.5 text-[12px] text-zinc-500">{fmtDateTime(r.processed_at)}</div>}
        {r.kind === 'cash' && r.status === 'pending' && (
          <div className="mt-2 flex gap-1.5">
            <button type="button" onClick={() => setProc({ r, status: 'rejected' })} className="btn-ghost btn-sm">Reject</button>
            <button type="button" onClick={() => setProc({ r, status: 'paid' })} className="btn-primary btn-sm">Mark paid</button>
          </div>
        )}
      </div>
    ) },
  ];

  return (
    <Page>
      <PageHeader title="Rewards"
        description="Players earn XP from reading and the Bible games, then swap it for rewards you create here. The app gives each player who redeems one unused voucher code. Accounts must be 3 days old to redeem, and game XP is capped at 60 a day."
        actions={<button type="button" onClick={() => setEdit({ ...EMPTY })} className="btn-primary"><Plus className="h-4 w-4" /> New reward</button>}>
        <Tabs label="Rewards" value={tab} onChange={(v) => setParams(v === 'items' ? {} : { tab: v }, { replace: true })}
          tabs={[
            { id: 'items', label: 'Rewards', count: items.length || undefined },
            { id: 'redeemed', label: 'Redeemed', count: pendingCash ? `${pendingCash} to pay` : undefined },
          ]} />
      </PageHeader>

      {tab === 'items' ? (
        <DataTable key="items" label="Rewards" columns={itemColumns} rows={items} loading={loading} error={error} onRetry={load}
          searchText={(it) => `${it.title} ${it.value_label || ''}`} searchPlaceholder="Search rewards"
          storageKey="rewards" onRowClick={(it) => setEdit(it)} rowLabel={(it) => it.title}
          rowActions={(it) => [
            ...(it.kind !== 'cash' ? [{ label: 'Add codes', icon: Ticket, onSelect: () => setCodesFor(it) }] : []),
            { label: 'Edit', icon: Pencil, onSelect: () => setEdit(it) },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(it) },
          ]}
          empty={{ icon: Gift, title: 'No rewards yet', description: 'Create a reward, then add the voucher codes players will get.',
            action: <button type="button" onClick={() => setEdit({ ...EMPTY })} className="btn-primary btn-sm"><Plus className="h-4 w-4" /> New reward</button> }} />
      ) : (
        <DataTable key="redeemed" label="Redeemed rewards" columns={redeemColumns} rows={redeems} loading={loading} error={error} onRetry={load}
          searchText={(r) => `${r.email} ${r.title} ${r.code || ''} ${r.account_name || ''}`} searchPlaceholder="Search player, reward or code"
          storageKey="rewards-redeemed" initialSort={{ id: 'when', dir: 'desc' }}
          empty={{ icon: Ticket, title: 'Nothing redeemed yet', description: 'When a player swaps XP for a reward, it appears here with the code they got.' }} />
      )}

      {edit && <ItemSheet item={edit} req={req} toast={toast} onClose={() => setEdit(null)} onSaved={(isNew, saved) => {
        setEdit(null); load();
        if (isNew && saved?.kind !== 'cash' && saved) setCodesFor({ ...saved, stock: 0 });
      }} />}
      {proc && <ProcessModal proc={proc} req={req} toast={toast} onClose={() => setProc(null)} onDone={() => { setProc(null); load(); }} />}
      {codesFor && <CodesModal item={codesFor} req={req} toast={toast} onClose={() => setCodesFor(null)} onSaved={() => { setCodesFor(null); load(); }} />}
    </Page>
  );
}

function ItemSheet({ item, req, toast, onClose, onSaved }) {
  const confirm = useConfirm();
  const isNew = !item.id;
  const start = useMemo(() => ({
    title: item.title || '', value_label: item.value_label || '', xp_cost: item.xp_cost != null ? String(item.xp_cost) : '',
    description: item.description || '', emoji: item.emoji || '🎁',
    per_user_limit: item.per_user_limit != null ? String(item.per_user_limit) : '', active: item.active !== false, kind: item.kind || 'voucher',
  }), [item]);
  const [f, setF] = useState(start);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(start);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const close = async () => {
    if (dirty && !(await confirm({ title: 'Discard your changes?', message: 'The reward changes you made aren’t saved.', confirmLabel: 'Discard', cancelLabel: 'Keep editing' }))) return;
    onClose();
  };

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    const xp = parseInt(f.xp_cost, 10);
    const limit = f.per_user_limit === '' ? null : parseInt(f.per_user_limit, 10);
    if (!f.title.trim()) errs.title = 'Give the reward a name.';
    if (!(xp > 0)) errs.xp_cost = 'Enter an XP price above 0.';
    if (limit !== null && !(limit >= 1)) errs.per_user_limit = 'Enter 1 or more, or leave it empty for no limit.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const body = { ...f, title: f.title.trim(), xp_cost: xp, per_user_limit: limit };
      if (!isNew) delete body.kind;   // the type can't change after it's made
      const r = await req(isNew ? '/api/admin/rewards' : `/api/admin/rewards/${item.id}`, isNew ? 'POST' : 'PUT', body);
      toast.success(isNew ? (f.kind === 'cash' ? 'Cash reward created.' : 'Reward created. Now add its voucher codes.') : 'Reward saved.');
      onSaved(isNew, r?.item);
    } catch (err) { toast.error(err.message || 'The reward could not be saved. Try again.'); } finally { setSaving(false); }
  };

  const err = (k) => errors[k] && <p id={`rw-${k}-err`} className="mt-1.5 text-[12px] text-red-700">{errors[k]}</p>;
  const desc = (k, hint) => (errors[k] ? `rw-${k}-err` : hint);
  const showType = CASH_ENABLED || f.kind === 'cash';

  return (
    <Sheet open onClose={close} size="md" title={isNew ? 'New reward' : `Edit ${item.title}`} sub="Something players can buy with their XP."
      footer={(
        <>
          <button type="button" onClick={close} className="btn-ghost">Cancel</button>
          <button type="submit" form="reward-form" disabled={saving || (!isNew && !dirty)} className="btn-primary">
            {saving ? 'Saving…' : isNew ? 'Create reward' : 'Save reward'}
          </button>
        </>
      )}>
      <form id="reward-form" onSubmit={save} noValidate className="space-y-4">
        {showType && (
          <div>
            <label htmlFor="rw-kind" className="label">Type</label>
            <select id="rw-kind" className="input" value={f.kind} disabled={!isNew} onChange={set('kind')} aria-describedby="rw-kind-hint">
              <option value="voucher">Voucher (codes you load)</option>
              <option value="cash">Cash payout (bank transfer)</option>
            </select>
            <p id="rw-kind-hint" className="mt-1.5 text-[12px] text-zinc-500">
              {f.kind === 'cash' ? 'The player enters bank details; you pay them yourself, then mark it paid.' : 'The player gets one of the voucher codes you load.'}
            </p>
          </div>
        )}
        <div className="grid grid-cols-[4.5rem_1fr] gap-3">
          <div>
            <label htmlFor="rw-emoji" className="label">Icon</label>
            <input id="rw-emoji" className="input text-center text-lg" value={f.emoji} onChange={set('emoji')} maxLength={4} />
          </div>
          <div>
            <label htmlFor="rw-title" className="label">Name</label>
            <input id="rw-title" className="input" value={f.title} onChange={set('title')} placeholder="MTN airtime" data-autofocus
              aria-invalid={!!errors.title} aria-describedby={desc('title')} />
            {err('title')}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rw-value" className="label">Value shown to players</label>
            <input id="rw-value" className="input" value={f.value_label} onChange={set('value_label')} placeholder="₦500" />
          </div>
          <div>
            <label htmlFor="rw-xp" className="label">XP price</label>
            <input id="rw-xp" className="input tabular" type="number" inputMode="numeric" min="1" value={f.xp_cost} onChange={set('xp_cost')} placeholder="5000"
              aria-invalid={!!errors.xp_cost} aria-describedby={desc('xp_cost', 'rw-xp-hint')} />
            {errors.xp_cost ? err('xp_cost') : <p id="rw-xp-hint" className="mt-1.5 text-[12px] text-zinc-500">You can change it at any time.</p>}
          </div>
        </div>
        <div>
          <label htmlFor="rw-desc" className="label">How to use it (optional)</label>
          <textarea id="rw-desc" className="input" rows={3} value={f.description} onChange={set('description')} placeholder="Dial *555*PIN# to load the airtime." />
        </div>
        <div>
          <label htmlFor="rw-limit" className="label">Most per person (optional)</label>
          <input id="rw-limit" className="input tabular sm:max-w-[12rem]" type="number" inputMode="numeric" min="1" value={f.per_user_limit} onChange={set('per_user_limit')}
            aria-invalid={!!errors.per_user_limit} aria-describedby={desc('per_user_limit', 'rw-limit-hint')} />
          {errors.per_user_limit ? err('per_user_limit') : <p id="rw-limit-hint" className="mt-1.5 text-[12px] text-zinc-500">Leave it empty for no limit.</p>}
        </div>
        <SwitchRow id="rw-active" label="Shown in the app" on={f.active} onChange={(v) => setF((p) => ({ ...p, active: v }))}>
          Players only see rewards that are shown.
        </SwitchRow>
      </form>
    </Sheet>
  );
}

function CodesModal({ item, req, toast, onClose, onSaved }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const count = useMemo(() => new Set(text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean)).size, [text]);
  const tooMany = count > 1000;

  const save = async (e) => {
    e.preventDefault();
    if (!count || tooMany) return;
    setSaving(true);
    try {
      const r = await req(`/api/admin/rewards/${item.id}/codes`, 'POST', { codes: text });
      toast.success(`Added ${fmtNumber(r.added)} code${r.added === 1 ? '' : 's'}${r.skipped_duplicates ? `. ${fmtNumber(r.skipped_duplicates)} were already there and were skipped` : ''}.`);
      onSaved();
    } catch (err) { toast.error(err.message || 'The codes could not be added. Try again.'); } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={`Add codes to ${item.title}`} sub={`${fmtNumber(item.stock)} unused code${Number(item.stock) === 1 ? '' : 's'} left now.`}
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form="codes-form" disabled={saving || !count || tooMany} className="btn-primary">
            {saving ? 'Adding…' : count ? `Add ${fmtNumber(count)} code${count === 1 ? '' : 's'}` : 'Add codes'}
          </button>
        </>
      )}>
      <form id="codes-form" onSubmit={save}>
        <label htmlFor="codes-text" className="label">Voucher codes</label>
        <textarea id="codes-text" className="input font-mono text-[13px]" rows={10} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={'1234-5678-9012\n2345-6789-0123'} data-autofocus spellCheck={false} aria-describedby="codes-hint" />
        <p id="codes-hint" className={`mt-1.5 text-[12px] ${tooMany ? 'text-red-700' : 'text-zinc-500'}`}>
          {tooMany ? `That’s ${fmtNumber(count)} codes. Add at most 1,000 at a time.` : 'One per line, or separated by commas. Codes already loaded are skipped. Up to 1,000 at a time.'}
        </p>
      </form>
    </Modal>
  );
}

function ProcessModal({ proc, req, toast, onClose, onDone }) {
  const { r, status } = proc;
  const paying = status === 'paid';
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await req(`/api/admin/rewards/redemptions/${r.id}`, 'PUT', { status, reference, note });
      toast.success(paying ? 'Marked as paid.' : `Rejected. ${fmtNumber(r.xp_cost)} XP went back to ${r.email}.`);
      onDone();
    } catch (err) { toast.error(err.message || 'It could not be updated. Try again.'); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={paying ? 'Mark as paid?' : 'Reject this request?'}
      sub={`${r.title}${r.value_label ? `, ${r.value_label}` : ''}, for ${r.email}`}
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form="proc-form" disabled={saving} className={paying ? 'btn-primary' : 'btn-danger'}>
            {saving ? 'Saving…' : paying ? 'Mark as paid' : 'Reject and return XP'}
          </button>
        </>
      )}>
      <form id="proc-form" onSubmit={save} className="space-y-4">
        <div className="rounded-md border border-zinc-200 bg-surface p-3 text-sm">
          <div className="font-medium text-ink">{r.account_name}</div>
          <div className="text-[13px] text-zinc-700"><span className="font-mono">{r.account_number}</span>, {r.bank_name}</div>
        </div>
        {paying ? (
          <>
            <p className="text-[13px] text-zinc-600">Only mark it paid after you’ve sent the money. You can’t undo this.</p>
            <div>
              <label htmlFor="proc-ref" className="label">Transfer reference (optional)</label>
              <input id="proc-ref" className="input" value={reference} onChange={(e) => setReference(e.target.value)} data-autofocus aria-describedby="proc-ref-hint" />
              <p id="proc-ref-hint" className="mt-1.5 text-[12px] text-zinc-500">Your bank or Paystack reference, for your records.</p>
            </div>
            <div>
              <label htmlFor="proc-note" className="label">Note to the player (optional)</label>
              <input id="proc-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sent to your GTBank account" />
            </div>
          </>
        ) : (
          <>
            <p className="text-[13px] text-zinc-600">The {fmtNumber(r.xp_cost)} XP goes back to the player and they can try again. You can’t undo this.</p>
            <div>
              <label htmlFor="proc-note" className="label">Reason (the player sees it)</label>
              <input id="proc-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="The account name doesn’t match" data-autofocus />
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
