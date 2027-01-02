// pages/archive/ArchiveBooks.jsx
// ─────────────────────────────────────────────────────────────────────────────
// GOFAMINT Archive › Books. Every archive book uses one template (the form
// below): details, category, cover, its package (free, or a price for a number
// of days), status, and versions of its title and blurb in other languages.
// A row opens the book's chapters (ArchiveChapters.jsx).
// API: /api/admin/archive/books (backend routes/archive.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookCopy, Plus, Pencil, Trash2, Eye, EyeOff, ListOrdered } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Page } from '../../components/ui/PageHeader.jsx';
import SectionHeader from '../../components/ui/SectionHeader.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { LANGS } from '../../constants.js';

// Same rule as the server: the id becomes the price id book_<id>.
export const bookSlug = (s) => String(s || '').toLowerCase().normalize('NFKD')
  .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 59);

export const naira = (kobo) => `₦${Math.round((Number(kobo) || 0) / 100).toLocaleString()}`;

const ACCENTS = [
  ['#1A56DB', 'Blue'], ['#7C3AED', 'Violet'], ['#059669', 'Green'],
  ['#DC2626', 'Red'], ['#F59E0B', 'Amber'], ['#0F172A', 'Slate'],
];

const EMPTY = {
  title: '', slug: '', subtitle: '', author: '', category_id: '', publication_year: '',
  language: 'en', tags: '', cover_image_url: '', cover_emoji: '📖', accent_color: '#1A56DB',
  description: '', status: 'draft', paid: false, price_naira: '', days: 365, translations: {},
};

const formOf = (b) => (b ? {
  ...EMPTY,
  ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v ?? ''])),
  category_id: b.category_id ?? '',
  tags: Array.isArray(b.tags) ? b.tags.join(', ') : '',
  paid: Number(b.price_kobo) > 0,
  price_naira: Number(b.price_kobo) > 0 ? String(Math.round(b.price_kobo / 100)) : '',
  days: b.days || 365,
  translations: b.translations || {},
} : { ...EMPTY });

export function Cover({ book, className = 'h-11 w-9 text-lg' }) {
  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md ${className}`} aria-hidden="true"
      style={{ background: book?.cover_image_url ? `center/cover url(${book.cover_image_url})` : (book?.accent_color || '#1A56DB') }}>
      {!book?.cover_image_url && (book?.cover_emoji || '📖')}
    </div>
  );
}

export function BookForm({ initial, categories, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState(() => formOf(initial));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setForm((f) => ({ ...f, [k]: v, ...(k === 'title' && !slugTouched ? { slug: bookSlug(v) } : {}) }));
  };

  async function save(e) {
    e?.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    setErrors({});
    const body = {
      title: form.title, subtitle: form.subtitle, author: form.author, description: form.description,
      category_id: form.category_id === '' ? null : Number(form.category_id),
      publication_year: form.publication_year === '' ? null : Number(form.publication_year),
      language: form.language, tags: form.tags, cover_image_url: form.cover_image_url,
      cover_emoji: form.cover_emoji, accent_color: form.accent_color, status: form.status,
      price_naira: form.paid ? Number(form.price_naira) : 0, days: Number(form.days) || 365,
      translations: compactTranslations(form.translations),
      ...(isNew ? { slug: form.slug } : {}),
    };
    try {
      const saved = isNew
        ? await req('/api/admin/archive/books', 'POST', body)
        : await req(`/api/admin/archive/books/${initial.id}`, 'PUT', body);
      toast.success(isNew ? `“${saved.title}” created.` : 'Book saved.');
      onSaved(saved, isNew);
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message || 'The book could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p id={`ab-err-${k}`} className="mt-1 text-[12px] font-medium text-red-600">{errors[k]}</p> : null);
  const inv = (k) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `ab-err-${k}` } : {});

  return (
    <Sheet
      open
      size="2xl"
      onClose={onClose}
      title={isNew ? 'New archive book' : initial.title}
      sub={isNew ? 'Write the chapters after you create it. A draft stays out of the app.' : 'Details, cover, package and translations.'}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="archive-book-form" className="btn-primary" disabled={saving || !form.title.trim()}>
            {saving ? 'Saving…' : isNew ? 'Create book' : 'Save book'}
          </button>
        </>
      )}
    >
      <form id="archive-book-form" onSubmit={save} className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="ab-title" className="label">Title</label>
              <input id="ab-title" className="input" value={form.title} onChange={set('title')} placeholder="Soul Winning Handbook" {...inv('title')} />
              <Err k="title" />
            </div>
            <div>
              <label htmlFor="ab-slug" className="label">Book ID</label>
              <input id="ab-slug" className="input font-mono text-[13px] disabled:bg-zinc-50 disabled:text-zinc-500"
                value={form.slug} disabled={!isNew} {...inv('slug')}
                onChange={(e) => { setSlugTouched(true); set('slug')(bookSlug(e.target.value)); }} />
              <p className="mt-1 text-[12px] text-zinc-500">
                {isNew ? <>Its price ID is <code className="font-mono">book_{form.slug || '…'}</code>. It can’t change after you create the book.</> : 'Set when the book was created.'}
              </p>
              <Err k="slug" />
            </div>
            <div>
              <label htmlFor="ab-category" className="label">Category</label>
              <select id="ab-category" className="input" value={form.category_id} onChange={set('category_id')} {...inv('category_id')}>
                <option value="">No category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (hidden)'}</option>)}
              </select>
              <Err k="category_id" />
            </div>
            <div>
              <label htmlFor="ab-author" className="label">Author</label>
              <input id="ab-author" className="input" value={form.author} onChange={set('author')} placeholder="GOFAMINT Literature Board" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ab-year" className="label">Year</label>
                <input id="ab-year" className="input tabular" inputMode="numeric" value={form.publication_year} onChange={set('publication_year')} placeholder="1998" {...inv('publication_year')} />
                <Err k="publication_year" />
              </div>
              <div>
                <label htmlFor="ab-language" className="label">Language</label>
                <select id="ab-language" className="input" value={form.language} onChange={set('language')}>
                  {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ab-subtitle" className="label">Subtitle</label>
              <input id="ab-subtitle" className="input" value={form.subtitle} onChange={set('subtitle')} placeholder="One line under the title" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ab-description" className="label">Description</label>
              <textarea id="ab-description" className="input min-h-[110px]" value={form.description} onChange={set('description')}
                placeholder="What the book is about. Shown on the book page." />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ab-tags" className="label">Tags</label>
              <input id="ab-tags" className="input" value={form.tags} onChange={set('tags')} placeholder="outreach, witnessing, new converts" aria-describedby="ab-tags-hint" />
              <p id="ab-tags-hint" className="mt-1 text-[12px] text-zinc-500">Separate tags with commas. Readers can search by tag.</p>
            </div>
          </div>

          <TranslationFields
            fields={[
              { key: 'title', label: 'Title', type: 'text' },
              { key: 'subtitle', label: 'Subtitle', type: 'text' },
              { key: 'description', label: 'Description', type: 'textarea', minH: 80 },
            ]}
            value={form.translations}
            onChange={(next) => setForm((f) => ({ ...f, translations: next }))}
            english={form}
          />
        </div>

        <div className="space-y-4">
          <div className="overflow-hidden rounded-lg border border-zinc-200">
            <div className="flex h-36 items-center justify-center text-5xl" aria-hidden="true"
              style={{ background: form.cover_image_url ? `center/cover url(${form.cover_image_url})` : form.accent_color }}>
              {!form.cover_image_url && <span>{form.cover_emoji || '📖'}</span>}
            </div>
            <div className="p-3">
              <div className="truncate text-sm font-medium text-ink">{form.title || 'Book title'}</div>
              <div className="truncate text-[12px] text-zinc-500">{form.author || 'Author'}</div>
            </div>
          </div>
          <div>
            <label htmlFor="ab-cover" className="label">Cover image link</label>
            <input id="ab-cover" className="input" type="url" value={form.cover_image_url} onChange={set('cover_image_url')} placeholder="https://…" {...inv('cover_image_url')} />
            <Err k="cover_image_url" />
          </div>
          <div className="grid grid-cols-[72px_1fr] gap-3">
            <div>
              <label htmlFor="ab-emoji" className="label">Emoji</label>
              <input id="ab-emoji" className="input text-center" value={form.cover_emoji} onChange={set('cover_emoji')} />
            </div>
            <fieldset>
              <legend className="label">Colour</legend>
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Cover colour">
                {ACCENTS.map(([c, name]) => (
                  <button key={c} type="button" role="radio" aria-checked={form.accent_color === c} aria-label={name} title={name}
                    onClick={() => set('accent_color')(c)}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 ring-offset-raised ${form.accent_color === c ? 'ring-ink' : 'ring-transparent'}`}
                    style={{ background: c }} />
                ))}
              </div>
              <Err k="accent_color" />
            </fieldset>
          </div>

          <fieldset className="rounded-lg border border-zinc-200 p-3">
            <legend className="px-1 text-[13px] font-medium text-ink">Package</legend>
            <Segmented label="Package" value={form.paid ? 'paid' : 'free'} onChange={(v) => set('paid')(v === 'paid')}
              options={[{ value: 'free', label: 'Free' }, { value: 'paid', label: 'Paid' }]} />
            {form.paid ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="ab-price" className="label">Price in naira</label>
                  <input id="ab-price" className="input tabular" inputMode="numeric" value={form.price_naira} onChange={set('price_naira')} placeholder="500" {...inv('price_naira')} />
                </div>
                <div>
                  <label htmlFor="ab-days" className="label">Days</label>
                  <input id="ab-days" className="input tabular" inputMode="numeric" value={form.days} onChange={set('days')} {...inv('days')} />
                </div>
                <p className="col-span-2 text-[12px] text-zinc-500">Chapter 1 stays free as a preview. Readers pay once for this many days. The price also shows in Money › Pricing.</p>
              </div>
            ) : <p className="mt-2 text-[12px] text-zinc-500">Every chapter is open to everyone.</p>}
            <Err k="price_naira" /><Err k="days" />
          </fieldset>

          <div>
            <label htmlFor="ab-status" className="label">Status</label>
            <select id="ab-status" className="input" value={form.status} onChange={set('status')}>
              <option value="draft">Draft, hidden from the app</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>
      </form>
    </Sheet>
  );
}

export default function ArchiveBooks() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null); // {} = new

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, c] = await Promise.all([req('/api/admin/archive/books'), req('/api/admin/archive/categories')]);
      setBooks(Array.isArray(b) ? b : []);
      setCategories(Array.isArray(c) ? c : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The archive could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => books.filter((b) => (!cat || String(b.category_id) === cat) && (!status || b.status === status)),
    [books, cat, status]);

  async function togglePublish(b) {
    const next = b.status === 'published' ? 'draft' : 'published';
    if (next === 'published' && !b.chapters) {
      toast.error('Write at least one chapter before you publish the book.');
      return;
    }
    try {
      await req(`/api/admin/archive/books/${b.id}`, 'PUT', { status: next });
      toast.success(next === 'published' ? `“${b.title}” is live in the app.` : `“${b.title}” is hidden from the app.`);
      load();
    } catch (e) { toast.error(e.message || 'The book could not be changed.'); }
  }

  async function remove(b) {
    const ok = await confirm({
      title: `Delete “${b.title}”?`,
      message: `The book and its ${b.chapters} chapter${b.chapters === 1 ? '' : 's'} leave the app. To hide it for now instead, set it back to Draft.`,
      confirmLabel: 'Delete book', irreversible: true, typeToConfirm: b.slug,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/archive/books/${b.id}`, 'DELETE');
      toast.success(`“${b.title}” deleted.`);
      load();
    } catch (e) { toast.error(e.message || 'The book could not be deleted.'); }
  }

  const published = books.filter((b) => b.status === 'published').length;
  const newBtn = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New book</button>;

  const columns = [
    { id: 'title', header: 'Book', hideable: false, sortValue: (b) => b.title,
      cell: (b) => (
        <div className="flex min-w-0 items-center gap-3">
          <Cover book={b} />
          <div className="min-w-0">
            <div className="truncate font-medium text-ink">{b.title}</div>
            <div className="truncate text-[12px] text-zinc-500">{[b.author, b.publication_year].filter(Boolean).join(', ') || b.slug}</div>
          </div>
        </div>
      ) },
    { id: 'category', header: 'Category', hideBelow: 'md', sortValue: (b) => b.category_name || '',
      cell: (b) => b.category_name || <span className="text-zinc-400">None</span> },
    { id: 'chapters', header: 'Chapters', align: 'right', hideBelow: 'sm', sortValue: (b) => b.chapters || 0, cell: (b) => b.chapters },
    { id: 'package', header: 'Package', hideBelow: 'lg', sortValue: (b) => Number(b.price_kobo) || 0,
      cell: (b) => (Number(b.price_kobo) > 0
        ? <span className="tabular">{naira(b.price_kobo)} <span className="text-[12px] text-zinc-500">for {b.days} days</span></span>
        : 'Free') },
    { id: 'status', header: 'Status', sortValue: (b) => b.status,
      cell: (b) => <StatusBadge status={b.status}>{b.status === 'published' ? 'Published' : 'Draft'}</StatusBadge> },
  ];

  return (
    <Page>
      <SectionHeader base="/archive" title="Books"
        description={`Church books in the app’s Archive: ${books.length} book${books.length === 1 ? '' : 's'}, ${published} published. Create a book, write its chapters, then publish it.`}
        actions={newBtn} />

      <DataTable label="Archive books" columns={columns} rows={shown} loading={loading} error={error} onRetry={load}
        searchText={(b) => [b.title, b.author, b.slug, ...(b.tags || [])].join(' ')} searchPlaceholder="Search title, author or tag"
        storageKey="archive-books" initialSort={{ id: 'title', dir: 'asc' }}
        filters={<>
          <label htmlFor="ab-filter-cat" className="sr-only">Category</label>
          <select id="ab-filter-cat" className="input h-8 w-auto py-0 text-[13px]" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Segmented label="Status" value={status} onChange={setStatus} options={[
            { value: '', label: 'All', count: books.length },
            { value: 'published', label: 'Published', count: published },
            { value: 'draft', label: 'Drafts', count: books.length - published },
          ]} />
        </>}
        onRowClick={(b) => navigate(`/archive/books/${b.id}`)}
        rowActions={(b) => [
          { label: 'Chapters', icon: ListOrdered, to: `/archive/books/${b.id}` },
          { label: 'Edit details', icon: Pencil, onSelect: () => setEditing(b) },
          b.status === 'published'
            ? { label: 'Unpublish', icon: EyeOff, onSelect: () => togglePublish(b) }
            : { label: 'Publish', icon: Eye, onSelect: () => togglePublish(b) },
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(b) },
        ]}
        empty={books.length
          ? { icon: BookCopy, title: 'No books match', description: 'Change the search or the filters.' }
          : { icon: BookCopy, title: 'No archive books yet', description: 'Create a book, then write its chapters.',
              action: <button type="button" onClick={() => setEditing({})} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New book</button> }} />

      {editing && (
        <BookForm
          initial={editing.id ? editing : null}
          categories={categories}
          req={req}
          toast={toast}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => { setEditing(null); if (isNew && saved?.id) navigate(`/archive/books/${saved.id}`); else load(); }}
        />
      )}
    </Page>
  );
}
