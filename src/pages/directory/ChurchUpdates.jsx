// pages/directory/ChurchUpdates.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Church updates: details church admins saved on their dashboard's Church
// profile, waiting for approval before the app's directory changes. Review
// shows the directory's current values beside the church's, changed rows
// marked. Approve writes the entry (or adds a new one) and links the church;
// Reject sends the church a note. API: /api/admin/assembly-updates
// (backend routes/churchProfile.js). Hidden when the backend doesn't have it.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useState } from 'react';
import { Building2, TriangleAlert } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';

const LABELS = {
  name: 'Name', pastor: 'Pastor', country: 'Country', state: 'State / province', city: 'City / town',
  admin_region: 'Church zone', district: 'District', postal_code: 'Postal code', address: 'Address',
  phone: 'Phone', email: 'Email', latitude: 'Latitude', longitude: 'Longitude',
};
const ORDER = Object.keys(LABELS);
const val = (k, v) => {
  if (v == null || v === '') return null;
  return k === 'latitude' || k === 'longitude' ? Number(v).toFixed(6) : String(v).trim();
};
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function ChurchUpdates({ req, toast, onChanged }) {
  const [list, setList] = useState(null);   // null = not available on this backend
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await req('/api/admin/assembly-updates');
      setList(r.updates || []);
    } catch (e) {
      if (e.status !== 404) toast.error(e.message || 'Could not load the church updates.');
      setList(null);
    }
  }, [req, toast]);
  useEffect(() => { load(); }, [load]);

  if (!list || !list.length) return null;

  return (
    <div className="card mb-4 overflow-hidden ring-amber-200">
      <div className="flex items-center gap-2 border-b border-zinc-100 bg-amber-50/60 px-5 py-3">
        <Building2 className="h-4 w-4 text-amber-700" />
        <h2 className="text-[15px] font-semibold text-ink">Church updates</h2>
        <Badge variant="amber">{list.length} waiting</Badge>
        <p className="ml-auto hidden text-xs text-zinc-500 sm:block">Saved by church admins on their Church profile. The app changes only when you approve.</p>
      </div>
      <ul className="divide-y divide-zinc-100">
        {list.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink">{u.church_name} <span className="font-normal text-zinc-500">· {u.church_email}</span></div>
              <div className="text-xs text-zinc-500">
                {u.assembly ? <>Update “{u.assembly.name}”</> : <>Add as a new assembly: “{u.fields.name}”</>}
                {' '}· sent {fmtDate(u.created_at)}
                {(u.other_church || u.clash) && <span className="ml-1 font-semibold text-amber-700">· check before approving</span>}
              </div>
            </div>
            <button className="btn-soft" onClick={() => setOpen(u)}>Review</button>
          </li>
        ))}
      </ul>
      {open && (
        <ReviewModal
          u={open}
          req={req}
          toast={toast}
          onClose={() => setOpen(null)}
          onDone={() => { setOpen(null); load(); onChanged?.(); }}
        />
      )}
    </div>
  );
}

function ReviewModal({ u, req, toast, onClose, onDone }) {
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
      toast.success(isNew ? `“${u.fields.name}” added to the directory.` : 'Directory updated.');
      onDone();
    } catch (e) {
      toast.error(e.message || 'Could not approve the update.');
    } finally { setBusy(false); }
  }
  async function reject() {
    setBusy(true);
    try {
      await req(`/api/admin/assembly-updates/${u.id}/reject`, 'POST', { note });
      toast.success(`Declined. ${u.church_name} will see your note.`);
      onDone();
    } catch (e) {
      toast.error(e.message || 'Could not reject the update.');
    } finally { setBusy(false); }
  }

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={`${u.church_name}: ${isNew ? 'new assembly' : `update “${base.name}”`}`}
      sub={`Sent ${fmtDate(u.created_at)} by ${u.church_email}. ${isNew ? 'Approving adds it to the app.' : `${changed.length} field${changed.length === 1 ? '' : 's'} change.`}`}
      footer={rejecting ? (
        <>
          <button className="btn-ghost" onClick={() => setRejecting(false)} disabled={busy}>Back</button>
          <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={reject} disabled={busy}>Decline update</button>
        </>
      ) : (
        <>
          <button className="btn-ghost" onClick={() => setRejecting(true)} disabled={busy}>Decline…</button>
          <button className="btn-primary" onClick={approve} disabled={busy}>{busy ? 'Saving…' : isNew ? 'Approve and add' : 'Approve changes'}</button>
        </>
      )}
    >
      <div className="space-y-4">
        {u.other_church && (
          <Warn>“{base?.name}” is already linked to the church account “{u.other_church}”. Approving links it to {u.church_name} as well.</Warn>
        )}
        {base?.kind === 'headquarters' && (
          <Warn>“{base.name}” is a headquarters entry. Check that {u.church_name} really is this church before approving.</Warn>
        )}
        {!current && u.clash && (
          <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800 ring-1 ring-amber-100">
            <div className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                The directory already has “{u.clash.name}” in {[u.clash.city, u.clash.country].filter(Boolean).join(', ')}, so adding a new one would fail.
                <label className="mt-2 flex items-center gap-2 font-semibold">
                  <input type="checkbox" className="h-4 w-4" checked={useClash} onChange={(e) => setUseClash(e.target.checked)} />
                  Apply this update to that entry instead
                </label>
              </div>
            </div>
          </div>
        )}

        {rejecting ? (
          <div>
            <label className="label" htmlFor="cu-note">Note to the church (optional)</label>
            <textarea id="cu-note" className="input min-h-[96px]" value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. The address is for the old building. Please check and send it again." />
            <p className="mt-1 text-xs text-zinc-500">They see this on their Church profile. The directory stays as it is.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg ring-1 ring-zinc-200">
              <table className="w-full text-sm">
                <thead className="bg-zinc-25">
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-4 py-2">Field</th>
                    {!isNew && <th className="px-4 py-2">In the app now</th>}
                    <th className="px-4 py-2">{isNew ? 'Church’s details' : 'Church’s update'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {ORDER.map((k) => {
                    const diff = !isNew && changed.includes(k);
                    const now = val(k, base?.[k]);
                    const next = val(k, u.fields[k]);
                    if (isNew && !next) return null;
                    return (
                      <tr key={k} className={diff ? 'bg-amber-50/60' : ''}>
                        <td className="whitespace-nowrap px-4 py-2 font-semibold text-zinc-600">{LABELS[k]}</td>
                        {!isNew && <td className={`px-4 py-2 ${diff && now ? 'text-zinc-500 line-through decoration-zinc-300' : 'text-zinc-700'}`}>{now || <span className="text-zinc-400">empty</span>}</td>}
                        <td className={`px-4 py-2 ${diff ? 'font-semibold text-ink' : 'text-zinc-700'}`}>{next || <span className="font-normal text-zinc-400">empty</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {val('latitude', u.fields.latitude) && val('longitude', u.fields.longitude) && (
              <a className="text-xs font-semibold text-brand-700 hover:underline" target="_blank" rel="noreferrer"
                href={`https://www.google.com/maps?q=${u.fields.latitude},${u.fields.longitude}`}>Check the church’s map pin</a>
            )}
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="label" htmlFor="cu-ver">Verification</label>
                <select id="cu-ver" className="input w-auto" value={verification} onChange={(e) => setVerification(e.target.value)}>
                  <option value="">{isNew ? 'Partial (default)' : `Keep (${base.verification})`}</option>
                  <option value="verified">Verified: address confirmed</option>
                  <option value="partial">Partial: shows “Confirm address”</option>
                </select>
              </div>
              {isNew && (
                <label className="flex items-center gap-2 pb-2.5 text-sm text-zinc-700">
                  <input type="checkbox" className="h-4 w-4" checked={published} onChange={(e) => setPublished(e.target.checked)} />
                  Show in the app
                </label>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function Warn({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800 ring-1 ring-amber-100">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
