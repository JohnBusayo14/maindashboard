// pages/archive/ArchiveBooks.jsx
// ─────────────────────────────────────────────────────────────────────────────
// GOFAMINT Archive › Books. Every archive book uses one template (the form
// below): details, category, cover, its package (free, or a price for a number
// of days), status, and Yoruba / Igbo / Hausa versions of its title and blurb.
// "Chapters" opens the chapter editor (ArchiveChapters.jsx).
// API: /api/admin/archive/books (backend routes/archive.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookCopy, Plus, RefreshCcw, Search, Pencil, Trash2, Eye, EyeOff, ListOrdered,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';

// Same rule as the server: the id becomes the price id book_<id>.
export const bookSlug = (s) => String(s || '').toLowerCase().normalize('NFKD')
  .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 59);

export const naira = (kobo) => `₦${Math.round((Number(kobo) || 0) / 100).toLocaleString()}`;

const LANGUAGES = [
  { code: 'en', label: 'English' }, { code: 'yo', label: 'Yorùbá' },
  { code: 'ig', label: 'Igbo' }, { code: 'ha', label: 'Hausa' },
];
const ACCENTS = ['#1A56DB', '#7C3AED', '#059669', '#DC2626', '#F59E0B', '#0F172A'];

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

function BookForm({ initial, categories, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState(() => formOf(initial));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setForm((f) => ({ ...f, [k]: v, ...(k === 'title' && !slugTouched ? { slug: bookSlug(v) } : {}) }));
  };

  async function save() {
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
      toast.error(err.message || 'Could not save the book.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p className="mt-1 text-xs font-medium text-red-600">{errors[k]}</p> : null);

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={isNew ? 'New archive book' : `Edit “${initial.title}”`}
      sub="Write the chapters after saving. Drafts are hidden from the app."
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.title.trim()}>
            {saving ? 'Saving…' : isNew ? 'Create book' : 'Save'}
          </button>
        </>
      )}
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Title</label>
              <input className="input" value={form.title} onChange={set('title')} placeholder="e.g. Soul Winning Handbook" />
              <Err k="title" />
            </div>
            <div>
              <label className="label">Book id</label>
              <input
                className="input font-mono text-[13px] disabled:bg-zinc-50 disabled:text-zinc-500"
                value={form.slug} disabled={!isNew}
                onChange={(e) => { setSlugTouched(true); set('slug')(bookSlug(e.target.value)); }}
              />
              <p className="mt-1 text-xs text-zinc-500">{isNew ? 'Used for its price (book_' + (form.slug || '…') + '). Can’t be changed later.' : 'Fixed after creation.'}</p>
              <Err k="slug" />
            </div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category_id} onChange={set('category_id')}>
                <option value="">— No category —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (hidden)'}</option>)}
              </select>
              <Err k="category_id" />
            </div>
            <div>
              <label className="label">Author</label>
              <input className="input" value={form.author} onChange={set('author')} placeholder="e.g. GOFAMINT Literature Board" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Year</label>
                <input className="input" inputMode="numeric" value={form.publication_year} onChange={set('publication_year')} placeholder="1998" />
                <Err k="publication_year" />
              </div>
              <div>
                <label className="label">Language</label>
                <select className="input" value={form.language} onChange={set('language')}>
                  {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Subtitle</label>
              <input className="input" value={form.subtitle} onChange={set('subtitle')} placeholder="One line under the title" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Description</label>
              <textarea className="input min-h-[110px]" value={form.description} onChange={set('description')} placeholder="What the book is about. Shown on the book page." />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Tags</label>
              <input className="input" value={form.tags} onChange={set('tags')} placeholder="outreach, witnessing, new converts" />
              <p className="mt-1 text-xs text-zinc-500">Comma-separated. Readers can search by tag.</p>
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
          {/* Cover preview */}
          <div className="overflow-hidden rounded-xl ring-1 ring-zinc-200">
            <div className="flex h-36 items-center justify-center text-5xl" style={{ background: form.cover_image_url ? `center/cover url(${form.cover_image_url})` : form.accent_color }}>
              {!form.cover_image_url && <span>{form.cover_emoji || '📖'}</span>}
            </div>
            <div className="p-3">
              <div className="truncate text-sm font-semibold text-ink">{form.title || 'Book title'}</div>
              <div className="truncate text-xs text-zinc-500">{form.author || 'Author'}</div>
            </div>
          </div>
          <div>
            <label className="label">Cover image link</label>
            <input className="input" value={form.cover_image_url} onChange={set('cover_image_url')} placeholder="https://…" />
            <Err k="cover_image_url" />
          </div>
          <div className="grid grid-cols-[72px_1fr] gap-3">
            <div>
              <label className="label">Emoji</label>
              <input className="input text-center" value={form.cover_emoji} onChange={set('cover_emoji')} />
            </div>
            <div>
              <label className="label">Colour</label>
              <div className="flex items-center gap-1.5">
                {ACCENTS.map((c) => (
                  <button key={c} type="button" onClick={() => set('accent_color')(c)} title={c}
                    className={`h-7 w-7 rounded-full ring-2 ${form.accent_color === c ? 'ring-ink' : 'ring-transparent'}`} style={{ background: c }} />
                ))}
              </div>
              <Err k="accent_color" />
            </div>
          </div>

          {/* Package */}
          <div className="rounded-xl bg-zinc-25 p-3 ring-1 ring-zinc-200">
            <label className="label">Package</label>
            <div className="flex rounded-lg bg-white p-0.5 text-sm ring-1 ring-zinc-200">
              {[[false, 'Free'], [true, 'Paid']].map(([v, l]) => (
                <button key={l} type="button" onClick={() => set('paid')(v)}
                  className={`flex-1 rounded-md px-3 py-1.5 font-semibold ${form.paid === v ? 'bg-brand-600 text-white' : 'text-zinc-600'}`}>{l}</button>
              ))}
            </div>
            {form.paid ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Price (₦)</label>
                  <input className="input" inputMode="numeric" value={form.price_naira} onChange={set('price_naira')} placeholder="500" />
                </div>
                <div>
                  <label className="label">Days</label>
                  <input className="input" inputMode="numeric" value={form.days} onChange={set('days')} />
                </div>
                <p className="col-span-2 text-xs text-zinc-500">Chapter 1 stays free as a preview. Readers pay once for this many days. Also shown in Commerce › Pricing.</p>
              </div>
            ) : <p className="mt-2 text-xs text-zinc-500">Every chapter is open to everyone.</p>}
            <Err k="price_naira" /><Err k="days" />
          </div>

          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              <option value="draft">Draft (hidden)</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function ArchiveBooks() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null); // {} = new
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, c] = await Promise.all([req('/api/admin/archive/books'), req('/api/admin/archive/categories')]);
      setBooks(Array.isArray(b) ? b : []);
      setCategories(Array.isArray(c) ? c : []);
    } catch (e) {
      toast.error(e.message || 'Could not load the archive.');
    } finally {
      setLoading(false);
    }
  }, [req, toast]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return books.filter((b) => (!cat || String(b.category_id) === cat)
      && (!status || b.status === status)
      && (!term || [b.title, b.author, b.slug, ...(b.tags || [])].join(' ').toLowerCase().includes(term)));
  }, [books, q, cat, status]);

  async function togglePublish(b) {
    const next = b.status === 'published' ? 'draft' : 'published';
    if (next === 'published' && !b.chapters) {
      toast.error('Write at least one chapter before publishing.');
      return;
    }
    try {
      await req(`/api/admin/archive/books/${b.id}`, 'PUT', { status: next });
      toast.success(next === 'published' ? `“${b.title}” is live in the app.` : `“${b.title}” is hidden.`);
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function remove() {
    try {
      await req(`/api/admin/archive/books/${deleting.id}`, 'DELETE');
      toast.success('Book deleted.');
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); }
  }

  const counts = { all: books.length, published: books.filter((b) => b.status === 'published').length };

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">GOFAMINT Archive</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Books</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Church books in the app’s GOFAMINT Archive: {counts.all} book{counts.all === 1 ? '' : 's'}, {counts.published} published.
            Create a book, write its chapters, then publish it.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New book</button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, author or tag" />
        </div>
        <select className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex rounded-lg bg-white p-0.5 text-sm ring-1 ring-zinc-200">
          {[['', 'All'], ['published', 'Published'], ['draft', 'Drafts']].map(([v, l]) => (
            <button key={l} onClick={() => setStatus(v)}
              className={`rounded-md px-3 py-1.5 font-semibold ${status === v ? 'bg-zinc-150 text-ink' : 'text-zinc-500'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading && !books.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : shown.length === 0 ? (
          <div className="py-16 text-center">
            <BookCopy className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">{books.length ? 'No books match' : 'No archive books yet'}</div>
            <div className="mt-1 text-xs text-zinc-500">{books.length ? 'Change the search or filters.' : 'Create the first one with “New book”.'}</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular">
              <thead className="bg-zinc-25">
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5">Book</th>
                  <th className="px-5 py-2.5">Category</th>
                  <th className="px-5 py-2.5 text-right">Chapters</th>
                  <th className="px-5 py-2.5">Package</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {shown.map((b) => (
                  <tr key={b.id} className="hover:bg-zinc-25">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md text-lg"
                          style={{ background: b.cover_image_url ? `center/cover url(${b.cover_image_url})` : (b.accent_color || '#1A56DB') }}>
                          {!b.cover_image_url && (b.cover_emoji || '📖')}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{b.title}</div>
                          <div className="truncate text-xs text-zinc-500">{[b.author, b.publication_year].filter(Boolean).join(' · ') || b.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-2.5 text-zinc-600">{b.category_name || <span className="text-zinc-400">—</span>}</td>
                    <td className="px-5 py-2.5 text-right">{b.chapters}</td>
                    <td className="px-5 py-2.5">
                      {Number(b.price_kobo) > 0
                        ? <span>{naira(b.price_kobo)} <span className="text-xs text-zinc-500">· {b.days} days</span></span>
                        : <Badge variant="green">Free</Badge>}
                    </td>
                    <td className="px-5 py-2.5">
                      {b.status === 'published' ? <Badge variant="blue">Published</Badge> : <Badge variant="amber">Draft</Badge>}
                    </td>
                    <td className="px-5 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/archive/books/${b.id}`} className="btn-soft px-2.5 py-1.5 text-xs"><ListOrdered className="h-3.5 w-3.5" /> Chapters</Link>
                        <button onClick={() => togglePublish(b)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title={b.status === 'published' ? 'Unpublish' : 'Publish'}>
                          {b.status === 'published' ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button onClick={() => setEditing(b)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setDeleting(b)} className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 className="h-4 w-4" /></button>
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
        <BookForm
          initial={editing.id ? editing : null}
          categories={categories}
          req={req}
          toast={toast}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}

      <Modal
        open={!!deleting}
        size="sm"
        onClose={() => setDeleting(null)}
        title="Delete this book?"
        sub={deleting ? `“${deleting.title}” and its ${deleting.chapters} chapter(s) will be removed from the app. This can’t be undone.` : ''}
        footer={(
          <>
            <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>Delete</button>
          </>
        )}
      >
        <p className="text-sm text-zinc-600">To hide it for now instead, set it back to Draft.</p>
      </Modal>
    </div>
  );
}
