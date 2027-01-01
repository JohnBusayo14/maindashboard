// pages/directory/Assemblies.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Directory › Local Assemblies: the GOFAMINT assemblies the app's "Find an
// assembly" page lists. Add or edit one with the form, or Import a JSON/CSV
// file: Preview shows what would be added or updated and any problems, and
// nothing is written until "Import" (a file with a problem imports nothing).
// "Partial" rows show "Confirm address" in the app and no map button; "Mark
// verified" once the address is confirmed. Hidden rows stay out of the app.
// Church updates (saved on a church's Church profile) wait above the list.
// API: /api/admin/assemblies (backend routes/assemblies.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin, Plus, RefreshCcw, Search, Pencil, Trash2, Eye, EyeOff, ShieldCheck, Upload, FileUp,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import ChurchUpdates from './ChurchUpdates.jsx';

const EMPTY = {
  name: '', kind: 'assembly', country: '', state: '', city: '', address: '', admin_region: '', district: '',
  postal_code: '', latitude: '', longitude: '', phone: '', email: '', pastor: '', verification: 'partial',
  verification_notes: '', source_url: '', published: true,
};
const formOf = (a) => (a ? {
  ...EMPTY,
  ...Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v ?? ''])),
  published: a.published !== false,
} : { ...EMPTY });

const place = (a) => [a.city, a.state, a.country].filter(Boolean).join(', ');

function AssemblyForm({ initial, countries, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState(() => formOf(initial));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setForm((f) => ({ ...f, [k]: v }));
  };

  async function save() {
    setSaving(true);
    setErrors({});
    const { id, created_at, updated_at, ...body } = form; // eslint-disable-line no-unused-vars
    try {
      const saved = isNew
        ? await req('/api/admin/assemblies', 'POST', body)
        : await req(`/api/admin/assemblies/${initial.id}`, 'PUT', body);
      toast.success(isNew ? `“${saved.name}” added.` : 'Assembly saved.');
      onSaved(saved);
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message || 'Could not save the assembly.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p className="mt-1 text-xs font-medium text-red-600">{errors[k]}</p> : null);
  const Field = ({ k, label, span, ...rest }) => (
    <div className={span ? 'sm:col-span-2' : ''}>
      <label className="label">{label}</label>
      <input className="input" value={form[k]} onChange={set(k)} {...rest} />
      <Err k={k} />
    </div>
  );

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={isNew ? 'New assembly' : `Edit “${initial.name}”`}
      sub="Leave a field empty when the source doesn’t publish it. Don’t guess coordinates."
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.name.trim() || !form.country.trim()}>
            {saving ? 'Saving…' : isNew ? 'Add assembly' : 'Save'}
          </button>
        </>
      )}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Field({ k: 'name', label: 'Name', span: true, placeholder: 'e.g. Victory House' })}
        <div>
          <label className="label">Type</label>
          <select className="input" value={form.kind} onChange={set('kind')}>
            <option value="assembly">Assembly</option>
            <option value="headquarters">Headquarters</option>
          </select>
        </div>
        <div>
          <label className="label">Country</label>
          <input className="input" list="assembly-countries" value={form.country} onChange={set('country')} placeholder="e.g. Ghana" />
          <datalist id="assembly-countries">{countries.map((c) => <option key={c} value={c} />)}</datalist>
          <Err k="country" />
        </div>
        {Field({ k: 'state', label: 'State / region', placeholder: 'e.g. Ashanti Region' })}
        {Field({ k: 'city', label: 'City / town', placeholder: 'e.g. Kumasi' })}
        <div className="sm:col-span-2">
          <label className="label">Address</label>
          <textarea className="input min-h-[70px]" value={form.address} onChange={set('address')} placeholder="Street, landmark, digital address" />
          <Err k="address" />
        </div>
        {Field({ k: 'admin_region', label: 'Church zone / region', placeholder: 'e.g. South Western Zone' })}
        {Field({ k: 'district', label: 'District' })}
        {Field({ k: 'postal_code', label: 'Postal code' })}
        <div className="grid grid-cols-2 gap-3">
          {Field({ k: 'latitude', label: 'Latitude', inputMode: 'decimal', placeholder: 'Confirmed only' })}
          {Field({ k: 'longitude', label: 'Longitude', inputMode: 'decimal', placeholder: 'Confirmed only' })}
        </div>
        {Field({ k: 'pastor', label: 'Pastor', placeholder: 'e.g. Pastor Philip Antwi' })}
        {Field({ k: 'phone', label: 'Phone', placeholder: 'Separate several with ;' })}
        {Field({ k: 'email', label: 'Email' })}
        {Field({ k: 'source_url', label: 'Source link', placeholder: 'https://' })}
        <div>
          <label className="label">Verification</label>
          <select className="input" value={form.verification} onChange={set('verification')}>
            <option value="verified">Verified: the address is confirmed</option>
            <option value="partial">Partial: the app shows “Confirm address”</option>
          </select>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-zinc-700">
          <input type="checkbox" checked={form.published} onChange={set('published')} /> Show in the app
        </label>
        <div className="sm:col-span-2">
          <label className="label">Notes (admin only)</label>
          <textarea className="input min-h-[70px]" value={form.verification_notes} onChange={set('verification_notes')} placeholder="What was checked, and what still needs confirming" />
        </div>
      </div>
    </Modal>
  );
}

const ACTION = { create: ['green', 'Add'], update: ['blue', 'Update'], error: ['red', 'Problem'] };

function ImportModal({ req, toast, onClose, onDone }) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  // JSON (an array, or the data file's { rows }) or CSV text.
  const body = () => {
    const t = text.trim();
    if (t.startsWith('{') || t.startsWith('[')) {
      const data = JSON.parse(t);
      return { rows: Array.isArray(data) ? data : data.rows };
    }
    return { csv: text };
  };

  async function run(dryRun) {
    setBusy(true);
    try {
      const res = await req('/api/admin/assemblies/import', 'POST', { ...body(), dry_run: dryRun });
      if (dryRun) setPreview(res);
      else {
        toast.success(`Imported ${res.imported}: ${res.create} added, ${res.update} updated.`);
        onDone();
      }
    } catch (e) {
      toast.error(e instanceof SyntaxError ? 'That JSON can’t be read. Check the file.' : (e.message || 'Import failed.'));
    } finally {
      setBusy(false);
    }
  }

  async function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    setText(await f.text());
    setPreview(null);
    e.target.value = '';
  }

  const ready = preview && !preview.errors;
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title="Import assemblies"
      sub="A JSON file (like scripts/data/gofamint-assemblies-2026-12.json) or a CSV with a header row. Rows with the same name, country and city update the existing ones; empty cells keep what is there."
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-soft" onClick={() => run(true)} disabled={busy || !text.trim()}>{busy && !ready ? 'Checking…' : 'Preview'}</button>
          <button className="btn-primary" onClick={() => run(false)} disabled={busy || !ready}>
            {ready ? `Import ${preview.total} row${preview.total === 1 ? '' : 's'}` : 'Import'}
          </button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".json,.csv,application/json,text/csv" className="hidden" onChange={pick} />
          <button className="btn-soft" onClick={() => fileRef.current?.click()}><FileUp className="h-4 w-4" /> Choose file</button>
          <span className="text-sm text-zinc-500">{fileName || 'or paste below'}</span>
        </div>
        <textarea
          className="input min-h-[120px] font-mono text-[12px]"
          value={text}
          onChange={(e) => { setText(e.target.value); setPreview(null); }}
          placeholder={'Assembly Name,Country,State/Province,City,Address,Pastor,Phone,Email,Verification Status\n…'}
        />
        {preview && (
          <div>
            <div className="mb-2 flex flex-wrap gap-2 text-sm">
              <Badge variant="green">{preview.create} to add</Badge>
              <Badge variant="blue">{preview.update} to update</Badge>
              <Badge variant="amber">{preview.partial} partial</Badge>
              {preview.errors ? <Badge variant="red">{preview.errors} with problems</Badge> : null}
            </div>
            {preview.errors ? <p className="mb-2 text-sm font-medium text-red-600">Fix the rows marked “Problem” and preview again. Nothing has been imported.</p> : null}
            <div className="max-h-[320px] overflow-auto rounded-lg ring-1 ring-zinc-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-zinc-25">
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-3 py-2">Row</th><th className="px-3 py-2">Assembly</th><th className="px-3 py-2">Place</th><th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {preview.rows.map((r) => (
                    <tr key={r.line} className={r.errors ? 'bg-red-50/50' : ''}>
                      <td className="px-3 py-1.5 text-zinc-500">{r.line}</td>
                      <td className="px-3 py-1.5">
                        <div className="font-medium text-ink">{r.name || <span className="text-zinc-400">(no name)</span>}</div>
                        {r.errors && <div className="text-xs text-red-600">{Object.values(r.errors).join(' ')}</div>}
                      </td>
                      <td className="px-3 py-1.5 text-zinc-600">{place(r)}</td>
                      <td className="px-3 py-1.5 text-right">
                        <Badge variant={ACTION[r.action][0]}>{ACTION[r.action][1]}</Badge>
                        {r.verification === 'partial' && !r.errors && <span className="ml-1"><Badge variant="amber">Partial</Badge></span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function Assemblies() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('');
  const [check, setCheck] = useState('');
  const [editing, setEditing] = useState(null); // {} = new
  const [deleting, setDeleting] = useState(null);
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await req('/api/admin/assemblies');
      setRows(Array.isArray(r) ? r : []);
    } catch (e) {
      toast.error(e.message || 'Could not load the assemblies.');
    } finally {
      setLoading(false);
    }
  }, [req, toast]);
  useEffect(() => { load(); }, [load]);

  const countries = useMemo(() => [...new Set(rows.map((r) => r.country))].sort(), [rows]);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((a) => (!country || a.country === country)
      && (!check || (check === 'hidden' ? !a.published : a.verification === check))
      && (!term || [a.name, a.city, a.state, a.pastor, a.address, a.admin_region].join(' ').toLowerCase().includes(term)));
  }, [rows, q, country, check]);

  async function patch(a, body, done) {
    try {
      await req(`/api/admin/assemblies/${a.id}`, 'PUT', body);
      toast.success(done);
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function remove() {
    try {
      await req(`/api/admin/assemblies/${deleting.id}`, 'DELETE');
      toast.success('Assembly deleted.');
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); }
  }

  const partial = rows.filter((a) => a.verification === 'partial').length;
  const hidden = rows.filter((a) => !a.published).length;

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Directory</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Local Assemblies</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            {rows.length} assembl{rows.length === 1 ? 'y' : 'ies'} in {countries.length} countr{countries.length === 1 ? 'y' : 'ies'}; {partial} partial, {hidden} hidden.
            {' '}Partial rows show “Confirm address” in the app and no map button.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setImporting(true)} className="btn-soft"><Upload className="h-4 w-4" /> Import</button>
          <button onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New assembly</button>
        </div>
      </div>

      <ChurchUpdates req={req} toast={toast} onChanged={load} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, city, pastor or zone" />
        </div>
        <select className="input w-auto" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex rounded-lg bg-white p-0.5 text-sm ring-1 ring-zinc-200">
          {[['', 'All'], ['verified', 'Verified'], ['partial', 'Partial'], ['hidden', 'Hidden']].map(([v, l]) => (
            <button key={l} onClick={() => setCheck(v)}
              className={`rounded-md px-3 py-1.5 font-semibold ${check === v ? 'bg-zinc-150 text-ink' : 'text-zinc-500'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading && !rows.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : shown.length === 0 ? (
          <div className="py-16 text-center">
            <MapPin className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">{rows.length ? 'No assemblies match' : 'No assemblies yet'}</div>
            <div className="mt-1 text-xs text-zinc-500">{rows.length ? 'Change the search or filters.' : 'Use “Import” with the starter file, or add one with “New assembly”.'}</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-25">
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5">Assembly</th>
                  <th className="px-5 py-2.5">Place</th>
                  <th className="px-5 py-2.5">Pastor</th>
                  <th className="px-5 py-2.5">Contact</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {shown.map((a) => (
                  <tr key={a.id} className={`hover:bg-zinc-25 ${a.published ? '' : 'opacity-60'}`}>
                    <td className="max-w-[280px] px-5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-ink" title={a.name}>{a.name}</span>
                        {a.kind === 'headquarters' && <Badge variant="violet">HQ</Badge>}
                      </div>
                      <div className="truncate text-xs text-zinc-500" title={a.address || ''}>{a.address || <span className="text-zinc-400">No street address</span>}</div>
                    </td>
                    <td className="px-5 py-2.5 text-zinc-600">
                      <div>{place(a)}</div>
                      {a.admin_region && <div className="text-xs text-zinc-500">{a.admin_region}</div>}
                    </td>
                    <td className="px-5 py-2.5 text-zinc-600">{a.pastor || <span className="text-zinc-400">—</span>}</td>
                    <td className="px-5 py-2.5 text-xs text-zinc-600">
                      {a.phone && <div>{a.phone}</div>}
                      {a.email && <div className="truncate">{a.email}</div>}
                      {!a.phone && !a.email && <span className="text-zinc-400">—</span>}
                    </td>
                    <td className="px-5 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {a.verification === 'verified' ? <Badge variant="green">Verified</Badge> : <Badge variant="amber">Partial</Badge>}
                        {!a.published && <Badge variant="zinc">Hidden</Badge>}
                      </div>
                    </td>
                    <td className="px-5 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        {a.verification === 'partial' && (
                          <button onClick={() => patch(a, { verification: 'verified' }, `“${a.name}” marked verified.`)} className="btn-soft px-2.5 py-1.5 text-xs" title="The address has been confirmed">
                            <ShieldCheck className="h-3.5 w-3.5" /> Mark verified
                          </button>
                        )}
                        <button onClick={() => patch(a, { published: !a.published }, a.published ? `“${a.name}” is hidden.` : `“${a.name}” is in the app.`)}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title={a.published ? 'Hide from the app' : 'Show in the app'}>
                          {a.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button onClick={() => setEditing(a)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setDeleting(a)} className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <AssemblyForm
          initial={editing.id ? editing : null}
          countries={countries}
          req={req}
          toast={toast}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
      {importing && (
        <ImportModal req={req} toast={toast} onClose={() => setImporting(false)} onDone={() => { setImporting(false); load(); }} />
      )}

      <Modal
        open={!!deleting}
        size="sm"
        onClose={() => setDeleting(null)}
        title="Delete this assembly?"
        sub={deleting ? `“${deleting.name}” will be removed from the directory. This can’t be undone.` : ''}
        footer={(
          <>
            <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>Delete</button>
          </>
        )}
      >
        <p className="text-sm text-zinc-600">To keep it but take it out of the app, hide it instead.</p>
      </Modal>
    </div>
  );
}
