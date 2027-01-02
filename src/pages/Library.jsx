// Library — every book in the app, whether it is shown, and where its content
// is edited. "Show in the app" saves straight away.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookMarked, FileText, Plus, Settings2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import BookFormModal from '../components/BookFormModal.jsx';
import ShowInAppSwitch from '../components/ShowInAppSwitch.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { VICTORY_BOOK_SLUG } from './victory/victoryData.js';

/** Where a book's content is edited. */
export function contentPath(b) {
  if (b.slug === 'sunday-school') return '/sunday-school/units';
  if (b.slug === VICTORY_BOOK_SLUG) return '/prayer-bulletin';
  if (b.slug === 'hymn_book') return '/hymns';
  return `/library/${b.id}`;
}

export default function Library() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();

  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [switching, setSwitching] = useState({});
  const creating = params.get('new') === '1';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await req('/api/books?include=unavailable');
      setBooks(Array.isArray(d) ? d : []);
      setError('');
    } catch (e) { setError(e.message || 'The book list could not be loaded.'); }
    finally { setLoading(false); }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const switchBook = async (book, available) => {
    setSwitching((s) => ({ ...s, [book.id]: true }));
    setBooks((list) => list.map((b) => (b.id === book.id ? { ...b, available } : b)));
    try {
      await req(`/api/admin/books/${book.id}`, 'PUT', { available });
      toast.success(available ? `${book.title} is shown in the app.` : `${book.title} is hidden from the app.`);
    } catch (e) {
      toast.error(e.message || 'The switch could not be saved.');
      setBooks((list) => list.map((b) => (b.id === book.id ? { ...b, available: !available } : b)));
    } finally { setSwitching((s) => ({ ...s, [book.id]: false })); }
  };

  const columns = [
    { id: 'title', header: 'Book', hideable: false, sortValue: (b) => b.title,
      cell: (b) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-base" aria-hidden="true">
            {b.cover_emoji || <BookMarked className="h-4 w-4 text-zinc-500" />}
          </span>
          <div className="min-w-0">
            <div className="font-medium text-ink">{b.title}</div>
            <div className="break-all font-mono text-[12px] text-zinc-500">{b.slug}</div>
          </div>
        </div>
      ) },
    { id: 'entries', header: 'Entries', align: 'right', hideBelow: 'sm', sortValue: (b) => Number(b.entries_count) || 0,
      cell: (b) => (Number(b.entries_count) || 0).toLocaleString() },
    { id: 'status', header: 'Status', hideBelow: 'md', sortValue: (b) => (b.available === false ? 1 : 0),
      cell: (b) => <StatusBadge tone={b.available === false ? 'neutral' : 'success'}>{b.available === false ? 'Hidden' : 'Shown'}</StatusBadge> },
    { id: 'switch', header: 'Shown', hideable: false,
      cell: (b) => (
        <ShowInAppSwitch size="sm" on={b.available !== false} busy={!!switching[b.id]}
          label={`Show ${b.title} in the app`} onChange={(v) => switchBook(b, v)} />
      ) },
    { id: 'order', header: 'Order', align: 'right', hidden: true, sortValue: (b) => b.sort_order ?? 100, cell: (b) => b.sort_order ?? '—' },
  ];

  return (
    <Page>
      <PageHeader title="Library"
        description="Every book in the Gospelar app. Switch a book off to hide it everywhere in the app, even if it has content."
        actions={<button type="button" className="btn-primary" onClick={() => setParams({ new: '1' })}><Plus className="h-4 w-4" /> New book</button>} />

      <DataTable label="Books" columns={columns} rows={books} loading={loading} error={error} onRetry={load}
        searchText={(b) => `${b.title} ${b.slug}`} searchPlaceholder="Search books" storageKey="library"
        initialSort={{ id: 'order', dir: 'asc' }}
        onRowClick={(b) => nav(contentPath(b))}
        rowActions={(b) => [
          { label: 'Open content', icon: FileText, to: contentPath(b) },
          { label: 'Book settings', icon: Settings2, onSelect: () => setEditing(b) },
        ]}
        empty={{ icon: BookMarked, title: 'No books yet', description: 'Create the first book, then add its entries.',
          action: <button type="button" className="btn-primary btn-sm" onClick={() => setParams({ new: '1' })}><Plus className="h-3.5 w-3.5" /> New book</button> }} />

      {(creating || editing) && (
        <BookFormModal initial={editing} req={req} toast={toast}
          onClose={() => { setEditing(null); if (creating) setParams({}); }}
          onSaved={() => { setEditing(null); if (creating) setParams({}); load(); }} />
      )}
    </Page>
  );
}
