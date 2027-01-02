// src/pages/victory/VictoryMonth.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Prayer Bulletin — the Victory Month book's overview.
//
//   Days · Vigils   tables of every entry; a row opens its own editor page.
//   Gaps            what each entry is still missing. The entry list only has
//                   focus, scripture and date, so this tab loads every entry in
//                   full when opened (and only then).
//
// The theme is the book's subtitle: it is edited on the book's Settings tab.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen, Users, CheckCircle2, Circle, ChevronRight, Plus, MoreHorizontal,
  Download, Upload, FileJson, Copy, RefreshCcw, Settings2,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import PageHeader, { Page } from '../../components/ui/PageHeader.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { SkeletonLines } from '../../components/ui/Skeleton.jsx';
import Menu, { MenuItem } from '../../components/ui/Menu.jsx';
import { fmtDate } from '../../components/ui/format.js';
import {
  loadMeta, loadDays, loadDay, saveDay, loadVigils, loadVigil, saveVigil,
  SEED_META, GROUP_ACCENT, GROUP_OPTIONS,
} from './victoryData.js';

export default function VictoryMonth() {
  const toast = useToast();
  const nav   = useNavigate();
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);

  const [meta,   setMeta]   = useState({ ...SEED_META });
  const [days,   setDays]   = useState([]);
  const [vigils, setVigils] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');
  const [tab,    setTab]    = useState('days');
  const [filter, setFilter] = useState('all');
  const [bulkOpen, setBulkOpen] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [m, d, v] = await Promise.all([
        loadMeta(req).catch(() => ({ ...SEED_META })),
        loadDays(req),
        loadVigils(req),
      ]);
      setMeta(m); setDays(d); setVigils(v); setError('');
    } catch (e) {
      setError(e.message || 'The Prayer Bulletin could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { refresh(); }, [refresh]);

  const written = days.filter((d) => d.focus?.trim()).length;
  const missingGroups = GROUP_OPTIONS.filter((g) => !vigils.some((v) => v.group === g));
  const nextDay = days.length ? Math.max(...days.map((d) => d.day)) + 1 : 1;

  const dayRows = useMemo(() => {
    if (filter === 'written') return days.filter((d) => d.focus?.trim());
    if (filter === 'empty') return days.filter((d) => !d.focus?.trim());
    return days;
  }, [days, filter]);

  const dayColumns = [
    { id: 'day', header: 'Day', align: 'right', hideable: false, sortValue: (d) => d.day, className: 'w-14',
      cell: (d) => <span className="font-mono text-[12px] text-zinc-500">{String(d.day).padStart(2, '0')}</span> },
    { id: 'focus', header: 'Focus', hideable: false, sortValue: (d) => d.focus || '',
      cell: (d) => d.focus
        ? <div className="min-w-0"><div className="line-clamp-2 font-medium text-ink">{d.focus}</div>{d.scripture && <div className="mt-0.5 text-[12px] text-zinc-500">{d.scripture}</div>}</div>
        : <StatusBadge tone="warning">Not written yet</StatusBadge> },
    { id: 'date', header: 'Date', hideBelow: 'md', sortValue: (d) => d.day, cell: (d) => <span className="whitespace-nowrap text-zinc-500">{d.date ? fmtDate(d.date) : '—'}</span> },
  ];
  const vigilColumns = [
    { id: 'group', header: 'Group', hideable: false, sortValue: (v) => v.group,
      cell: (v) => (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: GROUP_ACCENT[v.group] || '#6366F1' }} aria-hidden="true" />
          {v.group}{v.entry_number > 1 ? ` ${v.entry_number}` : ''}
        </span>
      ) },
    { id: 'focus', header: 'Focus', hideable: false, sortValue: (v) => v.focus || v.title || '',
      cell: (v) => (v.focus || v.title)
        ? <div className="min-w-0"><div className="line-clamp-2 font-medium text-ink">{v.focus || v.title}</div>{v.scripture && <div className="mt-0.5 text-[12px] text-zinc-500">{v.scripture}</div>}</div>
        : <StatusBadge tone="warning">Not written yet</StatusBadge> },
    { id: 'date', header: 'Date', hideBelow: 'md', cell: (v) => <span className="whitespace-nowrap text-zinc-500">{v.date ? fmtDate(v.date) : '—'}</span> },
  ];

  return (
    <Page>
      <PageHeader title="Prayer Bulletin"
        description={meta.theme ? `Victory Month ${meta.year}: “${meta.theme}”. Open a day or a vigil to edit it.` : 'The 30-day prayer bulletin and its group vigils. Open a day or a vigil to edit it.'}
        actions={<>
          <Menu label="More" width="w-60" trigger={(p) => (
            <button {...p} className="btn-ghost px-2.5" aria-label="More actions"><MoreHorizontal className="h-4 w-4" /></button>
          )}>
            <MenuItem icon={RefreshCcw} onSelect={refresh}>Reload from the server</MenuItem>
            <MenuItem icon={FileJson} onSelect={() => setBulkOpen(true)}>Import or export</MenuItem>
            {meta.bookId && <MenuItem icon={Settings2} onSelect={() => nav(`/library/${meta.bookId}/settings`)}>Book settings and theme</MenuItem>}
          </Menu>
          <button type="button" onClick={() => nav(`/prayer-bulletin/day/${nextDay}`)} className="btn-ghost"><Plus className="h-4 w-4" /> New day</button>
          <button type="button" onClick={() => nav('/prayer-bulletin/vigil/new')} className="btn-primary"><Plus className="h-4 w-4" /> New vigil</button>
        </>}>
        <Tabs label="Prayer Bulletin" value={tab} onChange={setTab} tabs={[
          { id: 'days', value: 'days', label: 'Days', count: loading ? undefined : days.length },
          { id: 'vigils', value: 'vigils', label: 'Vigils', count: loading ? undefined : vigils.length },
          { id: 'gaps', value: 'gaps', label: 'Gaps' },
        ]} />
      </PageHeader>

      {!loading && !error && (
        <dl className="mb-6 grid grid-cols-1 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-raised sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4">
            <dt className="text-[13px] text-zinc-500">Days with a focus</dt>
            <dd className="mt-1 flex items-baseline gap-1.5"><span className="tabular text-2xl font-semibold text-ink">{written}</span><span className="text-[13px] text-zinc-500">of {days.length}</span></dd>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden="true">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${days.length ? Math.round((written / days.length) * 100) : 0}%` }} />
            </div>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[13px] text-zinc-500">Group vigils</dt>
            <dd className="mt-1 flex items-baseline gap-1.5"><span className="tabular text-2xl font-semibold text-ink">{vigils.length}</span><span className="text-[13px] text-zinc-500">for {GROUP_OPTIONS.length - missingGroups.length} of {GROUP_OPTIONS.length} groups</span></dd>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[13px] text-zinc-500">No vigil yet</dt>
            <dd className="mt-1 text-[13px] text-ink">
              {missingGroups.length ? missingGroups.join(', ') : <span className="text-emerald-700">Every group has one</span>}
            </dd>
            {missingGroups.length > 0 && <button type="button" onClick={() => nav('/prayer-bulletin/vigil/new')} className="mt-2 text-[13px] font-medium text-brand-600 hover:underline">Add a vigil</button>}
          </div>
        </dl>
      )}

      {tab === 'days' && (
        <DataTable label="Days" columns={dayColumns} rows={dayRows} rowKey={(d) => d.day} loading={loading} error={error} onRetry={refresh}
          searchText={(d) => `${d.day} ${d.focus || ''} ${d.scripture || ''} ${d.date || ''}`} searchPlaceholder="Search days" storageKey="bulletin-days"
          initialSort={{ id: 'day', dir: 'asc' }} pageSize={50}
          filters={<Segmented label="Show" value={filter} onChange={setFilter} options={[
            { value: 'all', label: 'All', count: days.length },
            { value: 'written', label: 'Written', count: written },
            { value: 'empty', label: 'Not written yet', count: days.length - written },
          ]} />}
          onRowClick={(d) => nav(`/prayer-bulletin/day/${d.day}`)}
          rowActions={(d) => [{ label: 'Open the editor', icon: ChevronRight, to: `/prayer-bulletin/day/${d.day}` }]}
          empty={{ icon: BookOpen, title: filter === 'all' ? 'No days yet' : 'None here', description: filter === 'all' ? 'Add the first day of the bulletin.' : 'No day matches this filter.',
            action: filter === 'all'
              ? <button type="button" onClick={() => nav('/prayer-bulletin/day/1')} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New day</button>
              : <button type="button" onClick={() => setFilter('all')} className="btn-ghost btn-sm">Show all</button> }} />
      )}

      {tab === 'vigils' && (
        <DataTable label="Vigils" columns={vigilColumns} rows={vigils} loading={loading} error={error} onRetry={refresh}
          searchText={(v) => `${v.group} ${v.focus || ''} ${v.title || ''} ${v.scripture || ''}`} searchPlaceholder="Search vigils" storageKey="bulletin-vigils"
          onRowClick={(v) => nav(`/prayer-bulletin/vigil/${v.id}`)}
          rowActions={(v) => [{ label: 'Open the editor', icon: ChevronRight, to: `/prayer-bulletin/vigil/${v.id}` }]}
          empty={{ icon: Users, title: 'No vigils yet', description: 'Write a vigil guide for each group: Family, Youth, Women, Men and General.',
            action: <button type="button" onClick={() => nav('/prayer-bulletin/vigil/new')} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New vigil</button> }} />
      )}

      {tab === 'gaps' && !loading && (
        <Gaps req={req} days={days} vigils={vigils} onOpenDay={(n) => nav(`/prayer-bulletin/day/${n}`)} onOpenVigil={(id) => nav(`/prayer-bulletin/vigil/${id}`)} />
      )}

      {bulkOpen && (
        <BulkModal
          days={days}
          vigils={vigils}
          meta={meta}
          onClose={() => setBulkOpen(false)}
          onApply={async (parsed) => {
            // One upsert per entry, so one bad entry doesn't stop the rest.
            if (!meta?.bookId) return toast.error('The book hasn’t loaded yet. Try again in a moment.');
            let okDays = 0, okVigils = 0, fail = 0;
            for (const d of parsed.days || []) {
              try { await saveDay(req, meta.bookId, d); okDays++; } catch { fail++; }
            }
            for (const v of parsed.vigils || []) {
              try { await saveVigil(req, meta.bookId, v); okVigils++; } catch { fail++; }
            }
            await refresh();
            setBulkOpen(false);
            const detail = `Imported ${okDays} day${okDays === 1 ? '' : 's'} and ${okVigils} vigil${okVigils === 1 ? '' : 's'}${fail ? `; ${fail} failed` : ''}.`;
            if (fail) toast.error(detail);
            else      toast.success(detail);
          }}
        />
      )}
    </Page>
  );
}

/** Loads every entry in full, then shows what each one is missing. */
function Gaps({ req, days, vigils, onOpenDay, onOpenVigil }) {
  const [full, setFull] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError(''); setFull(null);
    try {
      const [d, v] = await Promise.all([
        Promise.all(days.map((x) => loadDay(req, x.day).catch(() => x))),
        Promise.all(vigils.map((x) => loadVigil(req, x).catch(() => x))),
      ]);
      setFull({ days: d, vigils: v });
    } catch (e) { setError(e.message || 'The entries could not be loaded.'); }
  }, [req, days, vigils]);
  useEffect(() => { load(); }, [load]);

  if (error) return <div className="card"><EmptyState tone="error" title="Couldn’t check the entries" description={error} action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} /></div>;
  if (!full) return <div className="card space-y-4 p-5" aria-busy="true"><p className="text-[13px] text-zinc-500">Reading every day and vigil…</p><SkeletonLines lines={4} /></div>;
  return <AuditPanel days={full.days} vigils={full.vigils} onOpenDay={onOpenDay} onOpenVigil={onOpenVigil} />;
}

// ── Audit panel ─────────────────────────────────────────────────────────────
// At-a-glance list of every day + every vigil with red/amber/green pills for
// each required field. Click-through to the editor jumps straight to the gap.
function AuditPanel({ days, vigils, onOpenDay, onOpenVigil }) {
  // Required-ish field set per item — same rules as the in-editor "missing"
  // banner so the two surfaces stay in agreement.
  const dayChecks = (d) => ({
    Focus:     !!d.focus?.trim(),
    Scripture: !!d.scripture?.trim(),
    Date:      !!d.date?.trim(),
    Message:   !!d.message?.trim(),
    Points:    Array.isArray(d.prayer_points) && d.prayer_points.filter((p) => p && p.trim()).length > 0,
    Focus_prayer: !!d.intercession?.trim(),
  });
  const vigilChecks = (v) => ({
    Focus:      !!v.focus?.trim(),
    Scripture:  !!v.scripture?.trim(),
    Message:    !!v.message?.trim(),
    Points:     Array.isArray(v.prayer_points) && v.prayer_points.filter((p) => p && p.trim()).length > 0,
    Discussion: Array.isArray(v.discussion)    && v.discussion.filter((p) => p && p.trim()).length > 0,
  });

  // Drill the days down to those that are NOT fully populated. Anything with
  // every box ticked is hidden — admins come here to fix things, not admire
  // completion. Toggle the "Show complete" checkbox to flip behaviour.
  const [showComplete, setShowComplete] = useState(false);
  const dayRows = useMemo(() => days.map((d) => {
    const checks = dayChecks(d);
    const missing = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
    return { d, checks, missing };
  }).filter((r) => showComplete || r.missing.length > 0)
    .sort((a, b) => a.d.day - b.d.day), [days, showComplete]);

  const vigilRows = useMemo(() => vigils.map((v) => {
    const checks = vigilChecks(v);
    const missing = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
    return { v, checks, missing };
  }).filter((r) => showComplete || r.missing.length > 0), [vigils, showComplete]);

  const incompleteDays   = days.filter((d) => Object.values(dayChecks(d)).some((v) => !v)).length;
  const incompleteVigils = vigils.filter((v) => Object.values(vigilChecks(v)).some((x) => !x)).length;

  return (
    <div className="space-y-6">
      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryTile label="Days incomplete"   value={incompleteDays}   total={days.length}   accent="text-amber-700" />
        <SummaryTile label="Vigils incomplete" value={incompleteVigils} total={vigils.length} accent="text-rose-700" />
        <SummaryTile label="Days complete"     value={days.length - incompleteDays}     total={days.length}   accent="text-emerald-700" />
        <SummaryTile label="Vigils complete"   value={vigils.length - incompleteVigils} total={vigils.length} accent="text-emerald-700" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-zinc-500">Entries that still need something. Open one to fill it in.</p>
        <label className="inline-flex items-center gap-2 text-sm text-zinc-600">
          <input type="checkbox" checked={showComplete} onChange={(e) => setShowComplete(e.target.checked)} className="h-4 w-4 accent-brand-600" />
          Show complete entries too
        </label>
      </div>

      {/* Days table */}
      <section className="card overflow-hidden p-0">
        <header className="border-b border-zinc-100 bg-zinc-25 px-4 py-3 text-[12px] font-medium text-zinc-600">
          Days · {dayRows.length} shown
        </header>
        {dayRows.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-zinc-500">
            Every day has everything it needs.
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {dayRows.map(({ d, checks, missing }) => (
              <li key={d.day}>
                <button onClick={() => onOpenDay(d.day)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50">
                  <span className="w-8 shrink-0 text-right font-mono text-[12px] text-zinc-500">{String(d.day).padStart(2, '0')}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold text-ink truncate">
                      {d.focus || <span className="text-zinc-400">No focus yet</span>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      {Object.entries(checks).map(([k, ok]) => (
                        <FieldPill key={k} label={k.replace('_', ' ')} ok={ok} />
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 text-[11px] font-semibold text-zinc-500">
                    {missing.length === 0
                      ? <span className="text-emerald-700">All set</span>
                      : <span className="text-amber-700">{missing.length} missing</span>}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Vigils table */}
      <section className="card overflow-hidden p-0">
        <header className="border-b border-zinc-100 bg-zinc-25 px-4 py-3 text-[12px] font-medium text-zinc-600">
          Vigils · {vigilRows.length} shown
        </header>
        {vigilRows.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-zinc-500">
            Every vigil has everything it needs.
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {vigilRows.map(({ v, checks, missing }) => (
              <li key={v.id}>
                <button onClick={() => onOpenVigil(v.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: (GROUP_ACCENT[v.group] || '#6366F1') + '20' }}>
                    <Users className="h-4 w-4" style={{ color: GROUP_ACCENT[v.group] || '#6366F1' }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold text-ink truncate">
                      <span style={{ color: GROUP_ACCENT[v.group] || '#6366F1' }}>{v.group}</span>
                      {' · '}
                      {v.focus || v.title || <span className="text-zinc-400">No focus yet</span>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      {Object.entries(checks).map(([k, ok]) => (
                        <FieldPill key={k} label={k} ok={ok} />
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 text-[11px] font-semibold text-zinc-500">
                    {missing.length === 0
                      ? <span className="text-emerald-700">All set</span>
                      : <span className="text-amber-700">{missing.length} missing</span>}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function SummaryTile({ label, value, total }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-raised p-4">
      <div className="text-[13px] text-zinc-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <div className="tabular text-2xl font-semibold text-ink">{value}</div>
        <div className="text-[13px] text-zinc-500">of {total}</div>
      </div>
    </div>
  );
}

function FieldPill({ label, ok }) {
  return (
    <span className={
      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium ' +
      (ok ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-500')
    }>
      {ok ? <CheckCircle2 className="h-3 w-3" aria-label="has" /> : <Circle className="h-3 w-3" aria-label="missing" />}
      {label}
    </span>
  );
}

// ── Bulk import / export modal ───────────────────────────────────────────────
// Plain JSON in/out — admins can paste from a spreadsheet they exported, or
// take the current snapshot and stash it in version control. Each entry that
// fails to import is reported individually so the rest still succeed.
function BulkModal({ days, vigils, meta, onClose, onApply }) {
  const exportPayload = useMemo(() => JSON.stringify({
    meta:   { year: meta.year, theme: meta.theme, window: meta.window, organisation: meta.organisation, pages: meta.pages },
    days:   days.map(({ day, date, focus, scripture, message, prayer_points, intercession, published }) =>
                    ({ day, date, focus, scripture, message, prayer_points, intercession, published })),
    vigils: vigils.map(({ id, group, entry_number, date, focus, scripture, message, discussion, prayer_points, published }) =>
                    ({ id, group, entry_number, date, focus, scripture, message, discussion, prayer_points, published })),
  }, null, 2), [days, vigils, meta]);

  const [text, setText] = useState(exportPayload);
  const [error, setError] = useState('');

  const copyExport = async () => {
    try { await navigator.clipboard.writeText(exportPayload); }
    catch { /* clipboard blocked — user can select-all + Ctrl+C from the textarea */ }
  };
  const downloadExport = () => {
    const blob = new Blob([exportPayload], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `victory-month-${meta.year || ''}.json`;
    a.click(); URL.revokeObjectURL(url);
  };

  const apply = () => {
    setError('');
    let parsed;
    try { parsed = JSON.parse(text); }
    catch (e) { setError(`Not valid JSON: ${e.message}`); return; }
    if (!parsed || typeof parsed !== 'object') { setError('Top-level value must be a JSON object.'); return; }
    const d = Array.isArray(parsed.days)   ? parsed.days   : [];
    const v = Array.isArray(parsed.vigils) ? parsed.vigils : [];
    if (d.length === 0 && v.length === 0) { setError('No `days` or `vigils` arrays found in the JSON.'); return; }
    onApply({ days: d, vigils: v });
  };

  return (
    <Modal
      open onClose={onClose}
      title="Import or export"
      sub="The whole bulletin as JSON. Importing updates the days and vigils in it and leaves the rest alone. Nothing is deleted."
      size="lg"
      footer={
        <>
          <button onClick={copyExport}    className="btn-ghost"><Copy className="h-3.5 w-3.5" /> Copy</button>
          <button onClick={downloadExport} className="btn-ghost"><Download className="h-3.5 w-3.5" /> Download</button>
          <div className="flex-1" />
          <button onClick={onClose}        className="btn-ghost">Cancel</button>
          <button onClick={apply}          className="btn-primary"><Upload className="h-3.5 w-3.5" /> Import</button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="rounded-md border border-zinc-200 bg-surface p-3 text-[13px] text-zinc-600">
          <span className="font-semibold text-ink">Shape:</span>{' '}
          <code className="rounded bg-white px-1 py-0.5 ring-1 ring-zinc-200">{'{ "days": [...], "vigils": [...] }'}</code>{' '}
          — each day needs a numeric <code>day</code>; each vigil needs <code>group</code> + <code>entry_number</code>.
          The export below is pre-populated with your current data so you can edit it in place and apply.
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          aria-label="Bulletin JSON"
          className="input min-h-[360px] font-mono text-[12px]"
        />
        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</div>
        )}
      </div>
    </Modal>
  );
}
