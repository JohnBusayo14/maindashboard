// pages/directory/ChurchUpdates.jsx
// ─────────────────────────────────────────────────────────────────────────────
// People › Local assemblies › Update requests: details church admins saved on
// their dashboard's Church profile, waiting for approval before the app's
// directory changes. Review (a side sheet) shows the directory's current
// values beside the church's, changed rows marked. Approve writes the entry
// (or adds a new one) and links the church; Decline sends the church a note.
// Approved and declined requests stay listed for reference.
// API: /api/admin/assembly-updates (backend routes/churchProfile.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, TriangleAlert } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { Page } from '../../components/ui/PageHeader.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { SwitchRow } from '../../components/ui/Switch.jsx';
import { useCrumb } from '../../components/ui/Breadcrumbs.jsx';
import { usePending } from '../../components/ui/pending.jsx';
import { fmtDate, timeAgo } from '../../components/ui/format.js';
import { AssembliesHeader } from './Assemblies.jsx';

const LABELS = {
  name: 'Name', pastor: 'Pastor', country: 'Country', state: 'State or province', city: 'City or town',
  admin_region: 'Church zone', district: 'District', postal_code: 'Postal code', address: 'Address',
  phone: 'Phone', email: 'Email', latitude: 'Latitude', longitude: 'Longitude',
};
const ORDER = Object.keys(LABELS);
const val = (k, v) => {
  if (v == null || v === '') return null;
  return k === 'latitude' || k === 'longitude' ? Number(v).toFixed(6) : String(v).trim();
};
const STATUS = [
  { value: 'pending', label: 'Waiting' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Declined' },
];

export default function ChurchUpdates() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const pending = usePending();
  const [params, setParams] = useSearchParams();
  const status = STATUS.some((s) => s.value === params.get('status')) ? params.get('status') : 'pending';
  useCrumb('Update requests');

  const [list, setList] = useState([]);
  const [waiting, setWaiting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await req(`/api/admin/assembly-updates?status=${status}`);
      setList(r.updates || []);
      setWaiting(r.pending ?? null);
    } catch (e) {
      setList([]);
      setError(e.status === 404 ? 'The server doesn’t have church update requests yet. Deploy the backend first.' : (e.message || 'Check the connection and try again.'));
    } finally { setLoading(false); }
  }, [req, status]);
  useEffect(() => { load(); }, [load]);

  const columns = [
    { id: 'church', header: 'Church', sortValue: (u) => u.church_name, cell: (u) => (
      <div className="min-w-0">
        <button type="button" onClick={() => setOpen(u)} className="max-w-full truncate text-left font-medium text-ink hover:underline">{u.church_name}</button>
        <div className="truncate text-[12px] text-zinc-500">{u.church_email}</div>
      </div>
    ) },
    { id: 'what', header: 'Request', sortValue: (u) => (u.assembly ? u.assembly.name : u.fields.name), cell: (u) => (
      <div className="min-w-0">
        <div className="truncate text-zinc-700">{u.assembly ? `Update ${u.assembly.name}` : `Add ${u.fields.name}`}</div>
        {u.status === 'pending' && (u.other_church || u.clash || u.assembly?.kind === 'headquarters') && (
          <div className="mt-0.5 flex items-center gap-1 text-[12px] font-medium text-amber-700"><TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" /> Check before approving</div>
        )}
        {u.status === 'rejected' && u.note && <div className="max-w-[320px] truncate text-[12px] text-zinc-500" title={u.note}>Note: {u.note}</div>}
      </div>
    ) },
    { id: 'sent', header: 'Sent', hideBelow: 'sm', sortValue: (u) => u.created_at, cell: (u) => (
      <time dateTime={u.created_at} title={fmtDate(u.created_at)} className="whitespace-nowrap text-zinc-600">{timeAgo(u.created_at)}</time>
    ) },
    ...(status === 'pending' ? [{ id: 'review', header: <span className="sr-only">Review</span>, hideable: false, align: 'right', cell: (u) => (
      <button type="button" className="btn-primary btn-sm" onClick={() => setOpen(u)} aria-label={`Review the request from ${u.church_name}`}>Review</button>
    ) }] : [{ id: 'reviewed', header: status === 'approved' ? 'Approved' : 'Declined', hideBelow: 'md', sortValue: (u) => u.reviewed_at, cell: (u) => (
      <span className="whitespace-nowrap text-zinc-600">{fmtDate(u.reviewed_at)}</span>
    ) }]),
  ];

  return (
    <Page>
      <AssembliesHeader description="Churches send these from their Church profile. The app’s directory changes only when you approve." />
      <DataTable key={status} label="Church update requests" columns={columns} rows={list} loading={loading} error={error} onRetry={load}
        searchText={(u) => `${u.church_name} ${u.church_email} ${u.fields?.name || ''} ${u.assembly?.name || ''}`} searchPlaceholder="Search church or assembly"
        initialSort={{ id: 'sent', dir: 'desc' }}
        filters={<Segmented label="Status" value={status} onChange={(v) => setParams(v === 'pending' ? {} : { status: v }, { replace: true })}
          options={STATUS.map((s) => ({ ...s, count: s.value === 'pending' ? waiting ?? undefined : undefined }))} />}
        onRowClick={(u) => setOpen(u)}
        empty={{ icon: Building2,
          title: status === 'pending' ? 'Nothing waiting' : status === 'approved' ? 'No approved requests yet' : 'No declined requests',
          description: status === 'pending' ? 'When a church saves its details on its Church profile, the request appears here.' : 'Requests you review are kept here.' }} />

      {open && (
        <ReviewSheet u={open} req={req} toast={toast} onClose={() => setOpen(null)}
          onDone={() => { setOpen(null); load(); pending.refresh?.(); }} />
      )}
    </Page>
  );
}

function ReviewSheet({ u, req, toast, onClose, onDone }) {
  const readOnly = u.status !== 'pending';
  const current = u.assembly;
  const [useClash, setUseClash] = useState(false);
  const base = current || (useClash ? u.clash : null);
  const [verification, setVerification] = useState('');
  const [published, setPublished] = useState(true);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const changed = ORDER.filter((k) => val(k, u.fields[k]) !== val(k, base?.[k]));
  const isNew = !base;

  async function approve() {
    setBusy(true);
    try {
      const body = {};
      if (verification) body.verification = verification;
      if (isNew) body.published = published;
      if (!current && useClash && u.clash) body.link_to = u.clash.id;
      await req(`/api/admin/assembly-updates/${u.id}/approve`, 'POST', body);
      toast.success(isNew ? `${u.fields.name} added to the directory.` : 'Directory updated.');
      onDone();
    } catch (e) {
      toast.error(e.message || 'The update could not be approved.');
    } finally { setBusy(false); }
  }
  async function reject(e) {
    e?.preventDefault();
    setBusy(true);
    try {
      await req(`/api/admin/assembly-updates/${u.id}/reject`, 'POST', { note });
      toast.success(`Declined. ${u.church_name} sees your note on its Church profile.`);
      onDone();
    } catch (err) {
      toast.error(err.message || 'The update could not be declined.');
    } finally { setBusy(false); }
  }

  const footer = readOnly ? <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
    : rejecting ? (
      <>
        <button type="button" className="btn-ghost" onClick={() => setRejecting(false)} disabled={busy}>Back</button>
        <button type="submit" form="decline-form" className="btn-danger" disabled={busy}>{busy ? 'Declining…' : 'Decline request'}</button>
      </>
    ) : (
      <>
        <button type="button" className="btn-ghost" onClick={() => setRejecting(true)} disabled={busy}>Decline…</button>
        <button type="button" className="btn-primary" onClick={approve} disabled={busy}>{busy ? 'Saving…' : isNew ? 'Approve and add' : 'Approve changes'}</button>
      </>
    );

  return (
    <Sheet open size="xl" onClose={onClose} footer={footer}
      title={isNew ? `${u.church_name}: add ${u.fields.name}` : `${u.church_name}: update ${base.name}`}
      sub={`Sent ${fmtDate(u.created_at)} by ${u.church_email}. ${readOnly ? '' : isNew ? 'Approving adds it to the app.' : `${changed.length} field${changed.length === 1 ? '' : 's'} change.`}`}>
      <div className="space-y-5">
        {readOnly && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <StatusBadge status={u.status}>{u.status === 'approved' ? 'Approved' : 'Declined'}</StatusBadge>
            <span className="text-zinc-600">{fmtDate(u.reviewed_at)}</span>
            {u.note && <span className="text-zinc-600">Note: {u.note}</span>}
          </div>
        )}
        {!readOnly && u.other_church && (
          <Warn>{base?.name} is already linked to the church account {u.other_church}. Approving links it to {u.church_name} as well.</Warn>
        )}
        {!readOnly && base?.kind === 'headquarters' && (
          <Warn>{base.name} is a headquarters entry. Check that {u.church_name} really is this church before approving.</Warn>
        )}
        {!readOnly && !current && u.clash && (
          <Warn>
            The directory already has {u.clash.name} in {[u.clash.city, u.clash.country].filter(Boolean).join(', ')}, so adding a new one would fail.
            <label className="mt-2 flex items-center gap-2 font-medium">
              <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={useClash} onChange={(e) => setUseClash(e.target.checked)} />
              Apply this update to that entry instead
            </label>
          </Warn>
        )}

        {rejecting ? (
          <form id="decline-form" onSubmit={reject}>
            <label className="label" htmlFor="cu-note">Note to the church (optional)</label>
            <textarea id="cu-note" className="input min-h-[96px]" value={note} onChange={(e) => setNote(e.target.value)} autoFocus
              placeholder="For example: The address is for the old building. Please check it and send it again." aria-describedby="cu-note-hint" />
            <p id="cu-note-hint" className="mt-1.5 text-[12px] text-zinc-500">They see it on their Church profile. The directory stays as it is.</p>
          </form>
        ) : (
          <>
            <div className="relative overflow-x-auto rounded-lg border border-zinc-200">
              <table className="w-full text-[13px]">
                <caption className="sr-only">{isNew ? 'The church’s details' : 'Directory values and the church’s update, changed fields marked'}</caption>
                <thead>
                  <tr className="border-b border-zinc-200 bg-surface text-left text-[12px] font-medium text-zinc-500">
                    <th scope="col" className="px-4 py-2 font-medium">Field</th>
                    {!isNew && <th scope="col" className="px-4 py-2 font-medium">In the app now</th>}
                    <th scope="col" className="px-4 py-2 font-medium">{isNew ? 'Church’s details' : 'Church’s update'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {ORDER.map((k) => {
                    const diff = !isNew && changed.includes(k);
                    const now = val(k, base?.[k]);
                    const next = val(k, u.fields[k]);
                    if (isNew && !next) return null;
                    return (
                      <tr key={k} className={diff ? 'bg-amber-50' : ''}>
                        <th scope="row" className="whitespace-nowrap px-4 py-2 text-left font-medium text-zinc-600">
                          {LABELS[k]}{diff && <span className="sr-only"> (changed)</span>}
                        </th>
                        {!isNew && <td className={`px-4 py-2 ${diff && now ? 'text-zinc-500 line-through decoration-zinc-400' : 'text-zinc-700'}`}>{now || <span className="text-zinc-400">Empty</span>}</td>}
                        <td className={`px-4 py-2 ${diff ? 'font-medium text-ink' : 'text-zinc-700'}`}>{next || <span className="font-normal text-zinc-400">Empty</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {val('latitude', u.fields.latitude) && val('longitude', u.fields.longitude) && (
              <a className="inline-block text-[13px] font-medium text-brand-700 hover:underline" target="_blank" rel="noreferrer"
                href={`https://www.google.com/maps?q=${u.fields.latitude},${u.fields.longitude}`}>Check the church’s map pin (opens Google Maps)</a>
            )}
            {!readOnly && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="cu-ver">Verification</label>
                  <select id="cu-ver" className="input" value={verification} onChange={(e) => setVerification(e.target.value)}>
                    <option value="">{isNew ? 'Partial (default)' : `Keep as it is (${base.verification})`}</option>
                    <option value="verified">Verified: the address is confirmed</option>
                    <option value="partial">Partial: shows “Confirm address”</option>
                  </select>
                </div>
                {isNew && (
                  <div className="sm:pt-6">
                    <SwitchRow id="cu-published" label="Show in the app" on={published} onChange={setPublished} />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

function Warn({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
