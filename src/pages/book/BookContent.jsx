// Book › Content — every section of a book (daily entries and group vigils).
// Editing one opens it in a side sheet; "Add days" creates empty days at once.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, CalendarPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
import EntryFormModal, { ENTRY_TYPES, VIGIL_TYPES, fmtDate } from '../../components/EntryFormModal.jsx';

const typeLabel = (t) => ENTRY_TYPES.find((x) => x.value === t)?.label || t;

export default function BookContent({ book, req, onCount }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await req(`/api/books/${book.slug}/entries`);
      const rows = list?.entries || [];
      setEntries(rows); setError('');
      onCount?.(rows.length);
    } catch (e) { setError(e.message || 'The sections could not be loaded.'); }
    finally { setLoading(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req, book.slug]);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    all: entries.length,
    daily: entries.filter((e) => e.entry_type === 'daily').length,
    vigils: entries.filter((e) => VIGIL_TYPES.has(e.entry_type)).length,
    empty: entries.filter((e) => !e.focus).length,   // the list has no message text, only focus
  }), [entries]);

  const rows = useMemo(() => {
    if (filter === 'daily') return entries.filter((e) => e.entry_type === 'daily');
    if (filter === 'vigils') return entries.filter((e) => VIGIL_TYPES.has(e.entry_type));
    if (filter === 'empty') return entries.filter((e) => !e.focus);
    return entries;
  }, [entries, filter]);

  // The list has light rows; fetch the whole section before editing it.
  const openEdit = async (row) => {
    try { setEditing(await req(`/api/books/${book.slug}/entries/${row.entry_number}?type=${row.entry_type}`)); }
    catch (e) { toast.error(e.message || 'The section could not be opened.'); }
  };

  const remove = async (row) => {
    const ok = await confirm({
      title: `Delete ${typeLabel(row.entry_type).toLowerCase()} section ${row.entry_number}?`,
      message: 'Its focus, scripture, message and prayer points are deleted from the app.',
      confirmLabel: 'Delete section', irreversible: true,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/books/${book.id}/entries/${row.entry_number}?type=${row.entry_type}`, 'DELETE');
      toast.success(`Section ${row.entry_number} deleted.`);
      load();
    } catch (e) { toast.error(e.message || 'The section could not be deleted.'); }
  };

  const columns = [
    { id: 'n', header: '#', align: 'right', hideable: false, sortValue: (e) => e.entry_number, className: 'w-14',
      cell: (e) => <span className="font-mono text-[12px] text-zinc-500">{String(e.entry_number).padStart(2, '0')}</span> },
    { id: 'type', header: 'Type', sortValue: (e) => e.entry_type, hideBelow: 'sm',
      cell: (e) => <span className="whitespace-nowrap">{typeLabel(e.entry_type)}</span> },
    { id: 'date', header: 'Date', hideBelow: 'md', sortValue: (e) => e.entry_date || '',
      cell: (e) => <span className="tabular whitespace-nowrap text-zinc-500">{fmtDate(e.entry_date)}</span> },
    { id: 'focus', header: 'Focus', hideable: false, sortValue: (e) => e.focus || '',
      cell: (e) => (
        <div className="min-w-0">
          {e.focus ? <div className="line-clamp-2 text-ink">{e.focus}</div> : <StatusBadge tone="warning">Not written yet</StatusBadge>}
        </div>
      ) },
    { id: 'scripture', header: 'Scripture', hideBelow: 'lg',
      cell: (e) => <span className="text-zinc-500">{e.scripture_text || '—'}</span> },
  ];

  return (
    <>
      <DataTable label={`${book.title} sections`} columns={columns} rows={rows} rowKey={(e) => `${e.entry_type}_${e.entry_number}`}
        loading={loading} error={error} onRetry={load} storageKey="book-content"
        searchText={(e) => `${e.entry_number} ${e.entry_type} ${e.focus || ''} ${e.scripture_text || ''}`}
        searchPlaceholder="Search sections"
        initialSort={{ id: 'n', dir: 'asc' }} pageSize={50}
        filters={<Segmented label="Show" value={filter} onChange={setFilter} options={[
          { value: 'all', label: 'All', count: counts.all },
          { value: 'daily', label: 'Daily', count: counts.daily },
          { value: 'vigils', label: 'Group vigils', count: counts.vigils },
          { value: 'empty', label: 'Not written yet', count: counts.empty },
        ]} />}
        toolbar={<>
          <button type="button" className="btn-ghost btn-sm" onClick={() => setBulkOpen(true)}><CalendarPlus className="h-3.5 w-3.5" /> Add days</button>
          <button type="button" className="btn-primary btn-sm" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" /> Add section</button>
        </>}
        onRowClick={openEdit}
        rowActions={(e) => [
          { label: 'Edit', icon: Pencil, onSelect: () => openEdit(e) },
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(e) },
        ]}
        empty={filter === 'all'
          ? { icon: BookOpen, title: 'No sections yet', description: 'Add the first section, or add several empty days at once and fill them in.',
              action: <button type="button" className="btn-primary btn-sm" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" /> Add section</button> }
          : { icon: BookOpen, title: 'None of this kind', description: 'No section matches this filter.',
              action: <button type="button" className="btn-ghost btn-sm" onClick={() => setFilter('all')}>Show all</button> }} />

      {(creating || editing) && (
        <EntryFormModal book={book} initial={editing || undefined}
          defaultType={filter === 'vigils' ? 'family_vigil' : 'daily'}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
          req={req} toast={toast} />
      )}
      {bulkOpen && (
        <BulkAddDaysModal book={book}
          existingDailyNumbers={entries.filter((e) => e.entry_type === 'daily').map((e) => e.entry_number)}
          onClose={() => setBulkOpen(false)}
          onSaved={() => { setBulkOpen(false); load(); }}
          req={req} toast={toast} />
      )}
    </>
  );
}

// Add several empty daily entries in one call (POST /api/admin/books/:slug/seed,
// which upserts). Day numbers that already exist are skipped, so no content is
// overwritten. Starts after the highest existing day.
function BulkAddDaysModal({ book, existingDailyNumbers, onClose, onSaved, req, toast }) {
  const nextStart = useMemo(() => (existingDailyNumbers?.length ? Math.max(...existingDailyNumbers) + 1 : 1), [existingDailyNumbers]);
  const [startNumber, setStartNumber] = useState(String(nextStart));
  const [count, setCount] = useState('7');
  const [startDate, setStartDate] = useState('');
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => {
    const s = parseInt(startNumber, 10), c = parseInt(count, 10);
    if (!Number.isFinite(s) || !Number.isFinite(c) || s < 1 || c < 1) return { numbers: [], clashes: [], invalid: true };
    if (c > 365) return { numbers: [], clashes: [], invalid: true, tooMany: true };
    const numbers = Array.from({ length: c }, (_, i) => s + i);
    const existing = new Set(existingDailyNumbers || []);
    return { numbers, clashes: numbers.filter((n) => existing.has(n)), invalid: false };
  }, [startNumber, count, existingDailyNumbers]);

  const submit = async () => {
    if (preview.invalid) return toast.error(preview.tooMany ? 'Add at most 365 days at a time.' : 'Enter a start day and how many days, both 1 or more.');
    const clash = new Set(preview.clashes);
    const base = startDate ? new Date(startDate) : null;
    const entries = preview.numbers.filter((n) => !clash.has(n)).map((n) => {
      let entry_date = null;
      if (base && !Number.isNaN(base.getTime())) {
        const d = new Date(base); d.setDate(d.getDate() + (n - preview.numbers[0]));
        entry_date = d.toISOString().slice(0, 10);
      }
      return { entry_number: n, entry_type: 'daily', entry_date, sort_order: 100 + n };
    });
    if (!entries.length) return toast.error('Nothing to add: every one of those days already exists.');
    setSaving(true);
    try {
      const r = await req(`/api/admin/books/${book.slug}/seed`, 'POST', { entries });
      const made = r?.upserted ?? entries.length;
      const skipped = preview.clashes.length;
      toast.success(`Added ${made} day${made === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} that already existed` : ''}.`);
      onSaved();
    } catch (e) { toast.error(e.message || 'The days could not be added.'); }
    finally { setSaving(false); }
  };

  const n = preview.numbers.length - preview.clashes.length;
  return (
    <Modal open onClose={onClose} size="md" title="Add days"
      sub={`Empty daily sections in ${book.title}. Fill in their focus, scripture and message afterwards.`}
      footer={<>
        <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
        <button type="button" className="btn-primary" onClick={submit} disabled={saving || preview.invalid || n < 1}>
          {saving ? 'Adding…' : `Add ${n > 0 ? n : ''} day${n === 1 ? '' : 's'}`.replace('  ', ' ')}
        </button>
      </>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bulk-start" className="label">Start at day</label>
          <input id="bulk-start" type="number" min="1" inputMode="numeric" className="input" value={startNumber} onChange={(e) => setStartNumber(e.target.value)} />
          <p className="mt-1.5 text-[12px] text-zinc-500">The next free day is {nextStart}.</p>
        </div>
        <div>
          <label htmlFor="bulk-count" className="label">How many days</label>
          <input id="bulk-count" type="number" min="1" max="365" inputMode="numeric" className="input" value={count} onChange={(e) => setCount(e.target.value)} />
          <p className="mt-1.5 text-[12px] text-zinc-500">Up to 365 at a time.</p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="bulk-date" className="label">Date of the first day (optional)</label>
          <input id="bulk-date" type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <p className="mt-1.5 text-[12px] text-zinc-500">Each day after it is dated one day later.</p>
        </div>
      </div>
      <div className="mt-4 rounded-md border border-zinc-200 bg-surface p-3 text-[13px]" aria-live="polite">
        {preview.invalid ? (
          <p className="text-amber-700">{preview.tooMany ? 'Choose 365 days or fewer.' : 'Enter a start day and how many days.'}</p>
        ) : (
          <>
            <p className="text-zinc-600">Creates day{preview.numbers.length === 1 ? '' : 's'}{' '}
              <span className="tabular font-mono">{preview.numbers.length <= 12 ? preview.numbers.join(', ') : `${preview.numbers.slice(0, 6).join(', ')} … ${preview.numbers.slice(-2).join(', ')}`}</span>.</p>
            {preview.clashes.length > 0 && (
              <p className="mt-2 flex items-start gap-1.5 text-amber-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Day{preview.clashes.length === 1 ? '' : 's'} <span className="font-mono">{preview.clashes.join(', ')}</span> already exist and stay as they are.</span>
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
