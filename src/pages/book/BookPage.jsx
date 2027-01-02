// Book page — /library/:bookId (Content) and /library/:bookId/settings.
// Sunday School, the Prayer Bulletin and the Hymnal keep their own editors,
// so their Content tab links there; every book has the Settings tab.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { BookMarked } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import PageHeader, { Page } from '../../components/ui/PageHeader.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import { useCrumb } from '../../components/ui/Breadcrumbs.jsx';
import { contentPath } from '../Library.jsx';
import BookContent from './BookContent.jsx';
import BookSettings from './BookSettings.jsx';

export default function BookPage({ tab = 'content' }) {
  const { bookId } = useParams();
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const all = await req('/api/books?include=unavailable');
      const found = (all || []).find((b) => String(b.id) === String(bookId));
      if (!found) { setError('There is no book with this address. It may have been removed.'); return; }
      setBook(found);
    } catch (e) { setError(e.message || 'The book could not be loaded.'); }
  }, [req, bookId]);
  useEffect(() => { setBook(null); load(); }, [load]);

  useCrumb(book?.title);

  if (error) {
    return (
      <Page>
        <div className="card mt-6">
          <EmptyState tone="error" title="Couldn’t open this book" description={error}
            action={<><button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button><a href="/library" className="btn-ghost btn-sm">Back to the Library</a></>} />
        </div>
      </Page>
    );
  }
  if (!book) {
    return (
      <Page>
        <div className="mb-6 mt-1 space-y-2"><Skeleton className="h-7 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div>
        <Skeleton className="h-10 w-48" />
      </Page>
    );
  }

  const own = contentPath(book);                 // where this book's content is edited
  const special = own !== `/library/${book.id}`;
  if (tab === 'content' && special) return <Navigate to={own} replace />;

  const shown = book.available !== false;
  return (
    <Page>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-lg" aria-hidden="true">
              {book.cover_emoji || <BookMarked className="h-4 w-4 text-zinc-500" />}
            </span>
            <span className="min-w-0 break-words">{book.title}</span>
            <StatusBadge tone={shown ? 'success' : 'neutral'} className="align-middle">{shown ? 'Shown in the app' : 'Hidden'}</StatusBadge>
          </span>
        }
        description={book.subtitle || 'No theme yet. Add one in Settings.'}
      >
        <Tabs label="Book" tabs={[
          { label: 'Content', to: own, end: true, count: special ? undefined : Number(book.entries_count) || 0 },
          { label: 'Settings', to: `/library/${book.id}/settings` },
        ]} />
      </PageHeader>
      {tab === 'settings'
        ? <BookSettings book={book} req={req} onSaved={setBook} />
        : <BookContent book={book} req={req} onCount={(n) => setBook((b) => ({ ...b, entries_count: n }))} />}
    </Page>
  );
}
