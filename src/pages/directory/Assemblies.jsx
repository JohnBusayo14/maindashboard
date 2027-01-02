// pages/directory/Assemblies.jsx
// ─────────────────────────────────────────────────────────────────────────────
// People › Local assemblies › Directory: the GOFAMINT assemblies the app's
// "Find an assembly" page lists. Add or edit one in the side sheet, or Import
// a JSON/CSV file: Preview shows what would be added or updated and any
// problems, and nothing is written until "Import" (a file with a problem
// imports nothing). "Partial" rows show "Confirm address" in the app and no
// map button; "Mark verified" once the address is confirmed. Hidden rows stay
// out of the app. Church update requests are the other tab (ChurchUpdates.jsx).
// API: /api/admin/assemblies (backend routes/assemblies.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Plus, Pencil, Trash2, ShieldCheck, Upload, FileUp } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import PageHeader, { Page } from '../../components/ui/PageHeader.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import Switch, { SwitchRow } from '../../components/ui/Switch.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
import { usePending } from '../../components/ui/pending.jsx';

const EMPTY = {
  name: '', kind: 'assembly', country: '', state: '', city: '', address: '', admin_region: '', district: '',
  postal_code: '', latitude: '', longitude: '', phone: '', email: '', pastor: '', verification: 'partial',
  verification_notes: '', source_url: '', published: true,
};
const formOf = (a) => (a ? {
  ...EMPTY,
  ...Object.fromEntries(Object.entries(a).filter(([k]) => k in EMPTY).map(([k, v]) => [k, v ?? ''])),
  published: a.published !== false,
} : { ...EMPTY });

export const place = (a) => [a.city, a.state, a.country].filter(Boolean).join(', ');

/** The title and the Directory / Update requests tabs, shared by both pages. */
export function AssembliesHeader({ description, actions }) {
  const { counts } = usePending();
  return (
    <PageHeader title="Local assemblies" description={description} actions={actions}>
      <Tabs label="Local assemblies" tabs={[
        { to: '/assemblies', end: true, label: 'Directory' },
        { to: '/assemblies/updates', label: 'Update requests', count: counts?.updates || undefined },
      ]} />
    </PageHeader>
  );
}

function AssemblyForm({ initial, countries, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState(() => formOf(initial));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  async function save(e) {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = 'Enter the assembly’s name.';
    if (!form.country.trim()) err.country = 'Enter the country.';
    if (Object.keys(err).length) { setErrors(err); return; }
    setSaving(true);
    setErrors({});
    try {
      const saved = isNew
        ? await req('/api/admin/assemblies', 'POST', form)
        : await req(`/api/admin/assemblies/${initial.id}`, 'PUT', form);
      toast.success(isNew ? `${saved.name} added.` : 'Assembly saved.');
      onSaved(saved);
    } catch (err2) {
      setErrors(err2.fields || {});
      toast.error(err2.message || 'The assembly could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const input = (k, label, props = {}) => (
    <div className={props.span ? 'sm:col-span-2' : ''}>
      <label htmlFor={`as-${k}`} className="label">{label}</label>
      {props.area
        ? <textarea id={`as-${k}`} className={`input min-h-[72px] ${errors[k] ? 'border-red-400' : ''}`} value={form[k]} onChange={set(k)} placeholder={props.placeholder}
            aria-invalid={!!errors[k] || undefined} aria-describedby={errors[k] || props.hint ? `as-${k}-hint` : undefined} />
        : <input id={`as-${k}`} className={`input ${errors[k] ? 'border-red-400' : ''}`} value={form[k]} onChange={set(k)} placeholder={props.placeholder}
            inputMode={props.inputMode} type={props.type || 'text'} list={props.list} autoComplete="off" spellCheck={props.type === 'email' || props.type === 'url' ? false : undefined}
            aria-invalid={!!errors[k] || undefined} aria-describedby={errors[k] || props.hint ? `as-${k}-hint` : undefined} />}
      {errors[k] ? <p id={`as-${k}-hint`} className="mt-1.5 text-[12px] text-red-600" role="alert">{errors[k]}</p>
        : props.hint ? <p id={`as-${k}-hint`} className="mt-1.5 text-[12px] text-zinc-500">{props.hint}</p> : null}
    </div>
  );
  const group = (title, children) => (
    <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <legend className="mb-3 text-sm font-semibold text-ink">{title}</legend>
      {children}
    </fieldset>
  );

  return (
    <Sheet open size="xl" onClose={onClose} title={isNew ? 'New assembly' : `Edit ${initial.name}`}
      sub="Leave a field empty when the source doesn’t publish it. Don’t guess coordinates."
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="assembly-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Add assembly' : 'Save changes'}</button>
        </>
      )}>
      <form id="assembly-form" onSubmit={save} className="flex flex-col gap-8" noValidate>
        {group('Place', <>
          {input('name', 'Name', { span: true, placeholder: 'Victory House' })}
          <div>
            <label htmlFor="as-kind" className="label">Type</label>
            <select id="as-kind" className="input" value={form.kind} onChange={set('kind')}>
              <option value="assembly">Assembly</option>
              <option value="headquarters">Headquarters</option>
            </select>
          </div>
          {input('country', 'Country', { list: 'assembly-countries', placeholder: 'Ghana' })}
          <datalist id="assembly-countries">{countries.map((c) => <option key={c} value={c} />)}</datalist>
          {input('state', 'State or region', { placeholder: 'Ashanti Region' })}
          {input('city', 'City or town', { placeholder: 'Kumasi' })}
          {input('address', 'Address', { span: true, area: true, placeholder: 'Street, landmark, digital address' })}
          {input('latitude', 'Latitude', { inputMode: 'decimal', placeholder: 'Confirmed only', hint: 'Only from a confirmed map pin.' })}
          {input('longitude', 'Longitude', { inputMode: 'decimal', placeholder: 'Confirmed only' })}
        </>)}
        {group('Church', <>
          {input('admin_region', 'Church zone or region', { placeholder: 'South Western Zone' })}
          {input('district', 'District')}
          {input('pastor', 'Pastor', { placeholder: 'Pastor Philip Antwi' })}
          {input('postal_code', 'Postal code')}
        </>)}
        {group('Contact', <>
          {input('phone', 'Phone', { placeholder: '+233 20 555 0190', hint: 'Separate several numbers with ;' })}
          {input('email', 'Email', { type: 'email' })}
          {input('source_url', 'Source link', { span: true, type: 'url', placeholder: 'https://', hint: 'Where these details came from.' })}
        </>)}
        {group('In the app', <>
          <div className="sm:col-span-2">
            <label htmlFor="as-verification" className="label">Verification</label>
            <select id="as-verification" className="input" value={form.verification} onChange={set('verification')}>
              <option value="verified">Verified: the address is confirmed</option>
              <option value="partial">Partial: the app shows “Confirm address” and no map button</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <SwitchRow id="as-published" label="Show in the app" on={form.published} onChange={(v) => set('published')(v)}>
              Hidden assemblies stay in this list but not in the app’s “Find an assembly”.
            </SwitchRow>
          </div>
          {input('verification_notes', 'Notes (only admins see these)', { span: true, area: true, placeholder: 'What was checked, and what still needs confirming' })}
        </>)}
      </form>
    </Sheet>
  );
}

const ACTION = { create: ['success', 'Add'], update: ['info', 'Update'], error: ['danger', 'Problem'] };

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
      toast.error(e instanceof SyntaxError ? 'That JSON can’t be read. Check the file.' : (e.message || 'The import failed.'));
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
    <Modal open size="xl" onClose={onClose} title="Import assemblies"
      sub="A JSON file (like scripts/data/gofamint-assemblies-2026-12.json) or a CSV with a header row. Rows with the same name, country and city update the existing ones; empty cells keep what is there."
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-ghost" onClick={() => run(true)} disabled={busy || !text.trim()}>{busy && !ready ? 'Checking…' : 'Preview'}</button>
          <button type="button" className="btn-primary" onClick={() => run(false)} disabled={busy || !ready}>
            {ready ? `Import ${preview.total} row${preview.total === 1 ? '' : 's'}` : 'Import'}
          </button>
        </>
      )}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".json,.csv,application/json,text/csv" className="hidden" onChange={pick} aria-hidden="true" tabIndex={-1} />
          <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}><FileUp className="h-4 w-4" /> Choose file</button>
          <span className="text-sm text-zinc-500">{fileName || 'or paste it below'}</span>
        </div>
        <div>
          <label htmlFor="as-import-text" className="sr-only">File contents</label>
          <textarea id="as-import-text" className="input min-h-[120px] font-mono text-[12px]" value={text} spellCheck={false}
            onChange={(e) => { setText(e.target.value); setPreview(null); }}
            placeholder={'Assembly Name,Country,State/Province,City,Address,Pastor,Phone,Email,Verification Status\n…'} />
        </div>
        {preview && (
          <div>
            <div className="mb-2 flex flex-wrap gap-2">
              <StatusBadge tone="success">{preview.create} to add</StatusBadge>
              <StatusBadge tone="info">{preview.update} to update</StatusBadge>
              <StatusBadge tone="warning">{preview.partial} partial</StatusBadge>
              {preview.errors ? <StatusBadge tone="danger">{preview.errors} with problems</StatusBadge> : null}
            </div>
            {preview.errors ? <p className="mb-2 text-sm font-medium text-red-600" role="alert">Fix the rows marked “Problem” and preview again. Nothing has been imported.</p> : null}
            <div className="relative max-h-[320px] overflow-auto rounded-lg border border-zinc-200">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-zinc-200 text-left text-[12px] font-medium text-zinc-500">
                    <th scope="col" className="px-3 py-2">Row</th><th scope="col" className="px-3 py-2">Assembly</th>
                    <th scope="col" className="px-3 py-2">Place</th><th scope="col" className="px-3 py-2"><span className="sr-only">Result</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {preview.rows.map((r) => (
                    <tr key={r.line} className={r.errors ? 'bg-red-50' : ''}>
                      <td className="px-3 py-1.5 tabular text-zinc-500">{r.line}</td>
                      <td className="px-3 py-1.5">
                        <div className="font-medium text-ink">{r.name || <span className="text-zinc-400">No name</span>}</div>
                        {r.errors && <div className="text-[12px] text-red-600">{Object.values(r.errors).join(' ')}</div>}
                      </td>
                      <td className="px-3 py-1.5 text-zinc-600">{place(r)}</td>
                      <td className="whitespace-nowrap px-3 py-1.5 text-right">
                        <StatusBadge tone={ACTION[r.action][0]}>{ACTION[r.action][1]}</StatusBadge>
                        {r.verification === 'partial' && !r.errors && <StatusBadge tone="warning" className="ml-1">Partial</StatusBadge>}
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
  const confirm = useConfirm();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [country, setCountry] = useState('');
  const [check, setCheck] = useState('');
  const [editing, setEditing] = useState(null); // 'new' | row
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await req('/api/admin/assemblies');
      setRows(Array.isArray(r) ? r : []);
    } catch (e) {
      setError(e.message || 'Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const countries = useMemo(() => [...new Set(rows.map((r) => r.country))].sort(), [rows]);
  const inCountry = useMemo(() => rows.filter((a) => !country || a.country === country), [rows, country]);
  const shown = useMemo(() => inCountry.filter((a) => !check || (check === 'hidden' ? !a.published : a.verification === check)), [inCountry, check]);

  async function patch(a, body, done) {
    setBusy(a.id);
    try {
      await req(`/api/admin/assemblies/${a.id}`, 'PUT', body);
      toast.success(done);
      await load();
    } catch (e) { toast.error(e.message || 'The assembly could not be changed.'); }
    finally { setBusy(null); }
  }

  async function remove(a) {
    if (!(await confirm({
      title: `Delete ${a.name}?`,
      message: 'It’s removed from the directory and the app. A church linked to it keeps its profile but is no longer linked. To keep it but take it out of the app, hide it instead.',
      confirmLabel: 'Delete assembly',
      typeToConfirm: a.name,
    }))) return;
    try {
      await req(`/api/admin/assemblies/${a.id}`, 'DELETE');
      toast.success(`Deleted ${a.name}.`);
      load();
    } catch (e) { toast.error(e.message || 'The assembly could not be deleted.'); }
  }

  const partial = inCountry.filter((a) => a.verification === 'partial').length;
  const verified = inCountry.filter((a) => a.verification === 'verified').length;
  const hidden = inCountry.filter((a) => !a.published).length;

  const columns = [
    { id: 'name', header: 'Assembly', sortValue: (a) => a.name, cell: (a) => (
      <div className="min-w-0 max-w-[300px]">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setEditing(a)} className="truncate text-left font-medium text-ink hover:underline" title={a.name}>{a.name}</button>
          {a.kind === 'headquarters' && <StatusBadge tone="info" dot={false}>HQ</StatusBadge>}
        </div>
        <div className="truncate text-[12px] text-zinc-500" title={a.address || ''}>{a.address || 'No street address'}</div>
      </div>
    ) },
    { id: 'place', header: 'Place', hideBelow: 'md', sortValue: (a) => place(a), cell: (a) => (
      <div className="min-w-0">
        <div className="text-zinc-700">{place(a)}</div>
        {a.admin_region && <div className="text-[12px] text-zinc-500">{a.admin_region}</div>}
      </div>
    ) },
    { id: 'pastor', header: 'Pastor', hideBelow: 'lg', sortValue: (a) => a.pastor, cell: (a) => a.pastor || <span className="text-zinc-400">None</span> },
    { id: 'contact', header: 'Contact', hideBelow: 'lg', hidden: true, cell: (a) => (
      <div className="min-w-0 text-[12px] text-zinc-600">
        {a.phone && <div>{a.phone}</div>}
        {a.email && <div className="truncate">{a.email}</div>}
        {!a.phone && !a.email && <span className="text-zinc-400">None</span>}
      </div>
    ) },
    { id: 'check', header: 'Address', sortValue: (a) => a.verification, cell: (a) => (
      a.verification === 'verified' ? <StatusBadge tone="success">Verified</StatusBadge> : <StatusBadge tone="warning">Partial</StatusBadge>
    ) },
    { id: 'shown', header: 'In the app', hideable: false, hideBelow: 'sm', sortValue: (a) => (a.published ? 1 : 0), className: 'w-24', cell: (a) => (
      <Switch size="sm" on={a.published} busy={busy === a.id} label={`Show ${a.name} in the app`}
        onChange={() => patch(a, { published: !a.published }, a.published ? `${a.name} is hidden from the app.` : `${a.name} is in the app.`)} />
    ) },
  ];

  return (
    <Page>
      <AssembliesHeader
        description={`${rows.length} assembl${rows.length === 1 ? 'y' : 'ies'} in ${countries.length} countr${countries.length === 1 ? 'y' : 'ies'}, listed in the app’s “Find an assembly”. Partial ones show “Confirm address” and no map button.`}
        actions={<>
          <button type="button" onClick={() => setImporting(true)} className="btn-ghost"><Upload className="h-4 w-4" /> Import</button>
          <button type="button" onClick={() => setEditing('new')} className="btn-primary"><Plus className="h-4 w-4" /> New assembly</button>
        </>} />

      <DataTable label="Local assemblies" columns={columns} rows={shown} loading={loading} error={error} onRetry={load}
        searchText={(a) => [a.name, a.city, a.state, a.pastor, a.address, a.admin_region].join(' ')} searchPlaceholder="Search name, city, pastor or zone"
        storageKey="assemblies" initialSort={{ id: 'name', dir: 'asc' }} pageSize={50}
        filters={<>
          <label htmlFor="as-filter-country" className="sr-only">Country</label>
          <select id="as-filter-country" className="input h-8 w-auto py-0 text-[13px]" value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">All countries</option>
            {countries.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <Segmented label="Status" value={check} onChange={setCheck} options={[
            { value: '', label: 'All', count: inCountry.length },
            { value: 'verified', label: 'Verified', count: verified },
            { value: 'partial', label: 'Partial', count: partial },
            { value: 'hidden', label: 'Hidden', count: hidden },
          ]} />
        </>}
        onRowClick={(a) => setEditing(a)} rowLabel={(a) => a.name}
        rowActions={(a) => [
          { label: 'Edit', icon: Pencil, onSelect: () => setEditing(a) },
          ...(a.verification === 'partial' ? [{ label: 'Mark verified', icon: ShieldCheck, onSelect: () => patch(a, { verification: 'verified' }, `${a.name} marked verified.`) }] : []),
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(a) },
        ]}
        empty={rows.length
          ? { icon: MapPin, title: 'No assemblies match', description: 'Change the search or the filters.' }
          : { icon: MapPin, title: 'No assemblies yet', description: 'Import the starter file, or add one with New assembly.',
              action: <button type="button" onClick={() => setImporting(true)} className="btn-primary btn-sm"><Upload className="h-3.5 w-3.5" /> Import</button> }} />

      {editing && (
        <AssemblyForm initial={editing === 'new' ? null : editing} countries={countries} req={req} toast={toast}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
      {importing && (
        <ImportModal req={req} toast={toast} onClose={() => setImporting(false)} onDone={() => { setImporting(false); load(); }} />
      )}
    </Page>
  );
}
