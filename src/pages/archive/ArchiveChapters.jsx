// pages/archive/ArchiveChapters.jsx
// ─────────────────────────────────────────────────────────────────────────────
// GOFAMINT Archive › Books › one book's chapters. Write, edit, reorder (drag a
// row, or the arrows) and delete chapters. A chapter is a title, an optional
// key verse, the text (same formatting toolbar as lessons: bold, italic,
// underline, bullets) and optional discussion questions, with Yoruba / Igbo /
// Hausa versions. API: /api/admin/archive/books/:id/chapters.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Plus, Pencil, Trash2, GripVertical, ChevronUp, ChevronDown, FileText, Eye, EyeOff,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import RichTextarea from '../../components/RichTextarea.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { naira } from './ArchiveBooks.jsx';

const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;

function ChapterForm({ bookId, initial, position, req, toast, onClose, onSaved }) {
  const isNew = initial?.number == null;
  const [form, setForm] = useState({
    title: initial?.title || '',
    key_verse: initial?.key_verse || '',
    body: initial?.body || '',
    questions: (initial?.questions || []).join('\n'),
    translations: initial?.translations || {},
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  async function save() {
    setSaving(true);
    try {
      await req(`/api/admin/archive/books/${bookId}/chapters`, 'POST', {
        ...(isNew ? {} : { number: initial.number }),
        title: form.title,
        key_verse: form.key_verse,
        body: form.body,
        questions: form.questions.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
        translations: compactTranslations(form.translations),
      });
      toast.success(isNew ? 'Chapter added.' : 'Chapter saved.');
      onSaved();
    } catch (e) {
      toast.error(e.message || 'Could not save the chapter.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={isNew ? `New chapter (${position})` : `Chapter ${position}`}
      sub={`${words(form.body).toLocaleString()} words`}
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.title.trim() || !form.body.trim()}>
            {saving ? 'Saving…' : isNew ? 'Add chapter' : 'Save'}
          </button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_260px]">
          <div>
            <label className="label">Chapter title</label>
            <input className="input" value={form.title} onChange={set('title')} placeholder="e.g. Why we witness" />
          </div>
          <div>
            <label className="label">Key verse (optional)</label>
            <input className="input" value={form.key_verse} onChange={set('key_verse')} placeholder="e.g. Mark 16:15" />
          </div>
        </div>
        <div>
          <label className="label">Text</label>
          <RichTextarea value={form.body} onChange={set('body')} className="min-h-[340px]" placeholder="Write or paste the chapter. Leave a blank line between paragraphs." />
        </div>
        <div>
          <label className="label">Discussion questions (optional)</label>
          <textarea className="input min-h-[80px]" value={form.questions} onChange={set('questions')} placeholder="One question per line" />
        </div>
        <TranslationFields
          fields={[
            { key: 'title', label: 'Chapter title', type: 'text' },
            { key: 'key_verse', label: 'Key verse', type: 'text' },
            { key: 'body', label: 'Text', type: 'textarea', minH: 220, rows: 10 },
          ]}
          value={form.translations}
          onChange={(next) => setForm((f) => ({ ...f, translations: next }))}
          english={form}
        />
      </div>
    </Modal>
  );
}

export default function ArchiveChapters() {
  const { bookId } = useParams();
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [book, setBook] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // {} = new
  const [deleting, setDeleting] = useState(null);
  const [dragFrom, setDragFrom] = useState(null);
  const [dragOver, setDragOver] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, c] = await Promise.all([
        req(`/api/admin/archive/books/${bookId}`),
        req(`/api/admin/archive/books/${bookId}/chapters`),
      ]);
      setBook(b);
      setChapters(Array.isArray(c) ? c : []);
    } catch (e) {
      toast.error(e.message || 'Could not load the book.');
    } finally {
      setLoading(false);
    }
  }, [req, toast, bookId]);
  useEffect(() => { load(); }, [load]);

  async function saveOrder(next) {
    const before = chapters;
    setChapters(next.map((c, i) => ({ ...c, position: i + 1 })));
    try {
      await req(`/api/admin/archive/books/${bookId}/chapters/order`, 'PUT', { numbers: next.map((c) => c.number) });
    } catch (e) {
      setChapters(before);
      toast.error(e.message || 'Could not save the order.');
    }
  }
  const move = (from, to) => {
    if (to < 0 || to >= chapters.length || from === to) return;
    const next = chapters.slice();
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    saveOrder(next);
  };

  async function remove() {
    try {
      await req(`/api/admin/archive/books/${bookId}/chapters/${deleting.number}`, 'DELETE');
      toast.success('Chapter deleted.');
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function togglePublish() {
    const next = book.status === 'published' ? 'draft' : 'published';
    try {
      await req(`/api/admin/archive/books/${bookId}`, 'PUT', { status: next });
      toast.success(next === 'published' ? 'The book is live in the app.' : 'The book is hidden.');
      load();
    } catch (e) { toast.error(e.message); }
  }

  const total = chapters.reduce((n, c) => n + words(c.body), 0);
  const paid = Number(book?.price_kobo) > 0;

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <Link to="/archive/books" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All archive books
      </Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg text-2xl"
            style={{ background: book?.cover_image_url ? `center/cover url(${book.cover_image_url})` : (book?.accent_color || '#1A56DB') }}>
            {!book?.cover_image_url && (book?.cover_emoji || '📖')}
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{book?.category_name || 'GOFAMINT Archive'}</div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{book?.title || (loading ? 'Loading…' : 'Book')}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-500">
              {book && (book.status === 'published' ? <Badge variant="blue">Published</Badge> : <Badge variant="amber">Draft</Badge>)}
              {book && (paid ? <Badge variant="violet">{naira(book.price_kobo)} · {book.days} days</Badge> : <Badge variant="green">Free</Badge>)}
              <span>{chapters.length} chapter{chapters.length === 1 ? '' : 's'} · {total.toLocaleString()} words</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {book && (
            <button className="btn-ghost" onClick={togglePublish} disabled={book.status !== 'published' && !chapters.length}>
              {book.status === 'published' ? <><EyeOff className="h-4 w-4" /> Unpublish</> : <><Eye className="h-4 w-4" /> Publish</>}
            </button>
          )}
          <button className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add chapter</button>
        </div>
      </div>

      {paid && chapters.length > 0 && (
        <div className="mb-4 rounded-lg bg-violet-50 px-4 py-2.5 text-sm text-violet-800">
          The first chapter is a free preview; readers unlock the rest for {naira(book.price_kobo)}.
        </div>
      )}

      <div className="card overflow-hidden">
        {loading && !chapters.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : chapters.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">No chapters yet</div>
            <div className="mt-1 text-xs text-zinc-500">Add the first chapter, then publish the book.</div>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {chapters.map((c, i) => (
              <li
                key={c.number}
                draggable
                onDragStart={() => setDragFrom(i)}
                onDragOver={(e) => { e.preventDefault(); setDragOver(i); }}
                onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                onDrop={(e) => { e.preventDefault(); if (dragFrom != null) move(dragFrom, i); setDragFrom(null); setDragOver(null); }}
                className={`flex items-center gap-3 px-4 py-3 hover:bg-zinc-25 ${dragOver === i && dragFrom !== i ? 'bg-brand-50' : ''} ${dragFrom === i ? 'opacity-50' : ''}`}
              >
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-300" />
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-600">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-ink">{c.title}</div>
                  <div className="truncate text-xs text-zinc-500">
                    {[c.key_verse, `${words(c.body).toLocaleString()} words`, c.questions?.length ? `${c.questions.length} questions` : null,
                      Object.keys(c.translations || {}).length ? `translated: ${Object.keys(c.translations).join(', ')}` : null].filter(Boolean).join(' · ')}
                  </div>
                </div>
                {paid && i === 0 && <Badge variant="green">Preview</Badge>}
                <div className="flex items-center gap-0.5">
                  <button onClick={() => move(i, i - 1)} disabled={i === 0} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" title="Move up"><ChevronUp className="h-4 w-4" /></button>
                  <button onClick={() => move(i, i + 1)} disabled={i === chapters.length - 1} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" title="Move down"><ChevronDown className="h-4 w-4" /></button>
                  <button onClick={() => setEditing({ ...c, position: i + 1 })} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setDeleting(c)} className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <ChapterForm
          bookId={bookId}
          initial={editing.number != null ? editing : null}
          position={editing.position || chapters.length + 1}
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
        title="Delete this chapter?"
        sub={deleting ? `“${deleting.title}” will be removed from the app. This can’t be undone.` : ''}
        footer={(
          <>
            <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>Delete</button>
          </>
        )}
      >
        <p className="text-sm text-zinc-600">The other chapters keep their order.</p>
      </Modal>
    </div>
  );
}
