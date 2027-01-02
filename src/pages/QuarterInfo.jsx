import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Star, CalendarDays } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/ui/Sheet.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { Page } from '../components/ui/PageHeader.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import TranslationFields from '../components/TranslationFields.jsx';
import { SundaySchoolHeader } from '../components/SundaySchool.jsx';

export default function QuarterInfo() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await req('/api/admin/quarter-info');
      setRows(Array.isArray(data) ? data : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The quarters could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req]);

  useEffect(() => { load(); }, [load]);

  const setCurrent = async (q) => {
    try {
      await req(`/api/admin/quarter-info/${q.id}/set-current`, 'POST');
      toast.success(`${q.quarter} is now the current quarter.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The current quarter could not be changed.');
    }
  };

  const onDelete = async (q) => {
    const ok = await confirm({ title: `Delete ${q.quarter} “${q.theme_title}”?`, message: 'The app stops showing this quarter’s theme and memory verse.',
      confirmLabel: 'Delete quarter', irreversible: true });
    if (!ok) return;
    try {
      await req(`/api/admin/quarter-info/${q.id}`, 'DELETE');
      toast.success(`${q.quarter} deleted.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The quarter could not be deleted.');
    }
  };

  const columns = [
    { id: 'q', header: 'Quarter', hideable: false, sortValue: (q) => `${q.year}-${q.quarter}`,
      cell: (q) => (
        <div className="flex flex-col items-start gap-1">
          <span className="whitespace-nowrap font-medium text-ink">{q.quarter}{String(q.quarter).includes(String(q.year)) ? '' : ` ${q.year}`}</span>
          {q.is_current && <StatusBadge tone="info">Current</StatusBadge>}
        </div>
      ) },
    { id: 'theme', header: 'Theme', hideable: false, sortValue: (q) => q.theme_title,
      cell: (q) => (
        <div className="min-w-0">
          <div className="font-medium text-ink">{q.theme_title}</div>
          {q.theme_sub && <div className="mt-0.5 line-clamp-1 text-[12px] text-zinc-500">{q.theme_sub}</div>}
        </div>
      ) },
    { id: 'book', header: 'Book', hideBelow: 'md', sortValue: (q) => q.book_full || q.book || '', cell: (q) => q.book_full || q.book || '—' },
    { id: 'lessons', header: 'Lessons', align: 'right', hideBelow: 'lg', sortValue: (q) => q.lesson_count ?? 0, cell: (q) => q.lesson_count ?? '—' },
    { id: 'period', header: 'Period', hideBelow: 'lg', cell: (q) => <span className="text-zinc-500">{q.period || '—'}</span> },
  ];

  return (
    <Page>
      <SundaySchoolHeader title="Quarters"
        description="The current quarter’s theme, period and memory verse show on the app’s Sunday School home."
        actions={<button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New quarter</button>} />

      <DataTable label="Quarters" columns={columns} rows={rows} loading={loading} error={error} onRetry={load}
        searchText={(q) => `${q.quarter} ${q.year} ${q.theme_title} ${q.book_full || ''}`} searchPlaceholder="Search quarters" storageKey="quarters"
        initialSort={{ id: 'q', dir: 'desc' }}
        onRowClick={setEditing}
        rowActions={(q) => [
          { label: 'Edit', icon: Pencil, onSelect: () => setEditing(q) },
          ...(q.is_current ? [] : [{ label: 'Make current', icon: Star, onSelect: () => setCurrent(q) }]),
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(q) },
        ]}
        empty={{ icon: CalendarDays, title: 'No quarters yet', description: 'Add this quarter’s theme so the app can show it.',
          action: <button type="button" onClick={() => setEditing({})} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New quarter</button> }} />

      {editing && (
        <QuarterModal
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
          req={req}
          toast={toast}
        />
      )}
    </Page>
  );
}

function QuarterModal({ initial, onClose, onSaved, req, toast }) {
  const isEdit = !!initial.id;
  const [form, setForm] = useState({
    quarter:      initial.quarter      ?? 'Q1',
    year:         initial.year         ?? new Date().getFullYear(),
    theme_title:  initial.theme_title  ?? '',
    theme_sub:    initial.theme_sub    ?? '',
    book:         initial.book         ?? '',
    book_full:    initial.book_full    ?? '',
    lesson_count: initial.lesson_count ?? 13,
    period:       initial.period       ?? '',
    memory_verse: initial.memory_verse ?? '',
    is_current:   !!initial.is_current,
    translations: initial.translations || {},
  });
  const [saving, setSaving] = useState(false);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.quarter || !form.theme_title.trim()) {
      return toast.error('Choose the quarter and give it a theme.');
    }
    setSaving(true);
    try {
      const body = { ...form, year: parseInt(form.year, 10) || new Date().getFullYear(),
                     lesson_count: parseInt(form.lesson_count, 10) || 13 };
      if (isEdit) await req(`/api/admin/quarter-info/${initial.id}`, 'PUT', body);
      else        await req('/api/admin/quarter-info', 'POST', body);
      toast.success(isEdit ? 'Quarter saved.' : 'Quarter created.');
      onSaved();
    } catch (err) {
      toast.error(err.message || 'The quarter could not be saved.');
    } finally {
      setSaving(false);
    }
  };


  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? `${initial.quarter} ${initial.year}` : 'New quarter'}
      sub={isEdit ? initial.theme_title : 'Its theme, period and memory verse, in English and other languages.'}
      size="lg"
      footer={
        <>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={submit} disabled={saving} className="btn-primary">
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create quarter'}
          </button>
        </>
      }
    >
      <form onSubmit={submit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="quarter-info-quarter" className="label">Quarter</label>
            <select id="quarter-info-quarter" className="input" value={form.quarter} onChange={(e) => setField('quarter', e.target.value)}>
              {['Q1', 'Q2', 'Q3', 'Q4'].map((q) => <option key={q}>{q}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="quarter-info-year" className="label">Year</label>
            <input id="quarter-info-year" type="number" className="input tabular" value={form.year} onChange={(e) => setField('year', e.target.value)} />
          </div>
          <div>
            <label htmlFor="quarter-info-lessons" className="label">Lessons</label>
            <input id="quarter-info-lessons" type="number" className="input tabular" value={form.lesson_count} onChange={(e) => setField('lesson_count', e.target.value)} />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="quarter-info-period" className="label">Period</label>
            <input id="quarter-info-period" className="input" value={form.period} onChange={(e) => setField('period', e.target.value)} placeholder="January – March 2026" />
          </div>

          <div>
            <label htmlFor="quarter-info-book-short" className="label">Book (short)</label>
            <input id="quarter-info-book-short" className="input" value={form.book} onChange={(e) => setField('book', e.target.value)} placeholder="Phlm" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="quarter-info-book-full-name" className="label">Book (full name)</label>
            <input id="quarter-info-book-full-name" className="input" value={form.book_full} onChange={(e) => setField('book_full', e.target.value)} placeholder="Philemon" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4">
          <div>
            <label htmlFor="quarter-info-theme" className="label">Theme</label>
            <input id="quarter-info-theme" className="input" value={form.theme_title} onChange={(e) => setField('theme_title', e.target.value)} placeholder="Kingdom living" />
          </div>
          <div>
            <label htmlFor="quarter-info-theme-subtitle" className="label">Theme subtitle</label>
            <input id="quarter-info-theme-subtitle" className="input" value={form.theme_sub} onChange={(e) => setField('theme_sub', e.target.value)} placeholder="Lessons from Matthew" />
          </div>
          <div>
            <label htmlFor="quarter-info-memory-verse" className="label">Memory verse</label>
            <textarea id="quarter-info-memory-verse" className="input min-h-[70px]" value={form.memory_verse} onChange={(e) => setField('memory_verse', e.target.value)} />
          </div>
        </div>

        <div className="mt-5">
          <TranslationFields
            fields={[
              { key: 'theme_title', label: 'Theme', type: 'text' },
              { key: 'theme_sub', label: 'Theme subtitle', type: 'text' },
              { key: 'period', label: 'Period', type: 'text' },
              { key: 'memory_verse', label: 'Memory verse', type: 'textarea', minH: 70 },
            ]}
            english={form}
            value={form.translations}
            onChange={(next) => setField('translations', next)} />
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-md border border-zinc-200 px-4 py-3">
          <input id="q-current" type="checkbox" checked={form.is_current} onChange={(e) => setField('is_current', e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-brand-600" />
          <label htmlFor="q-current" className="text-sm">
            <span className="font-medium text-ink">This is the current quarter</span>
            <span className="mt-0.5 block text-[13px] text-zinc-500">The app shows the current quarter on the Sunday School home.</span>
          </label>
        </div>
      </form>
    </Modal>
  );
}
