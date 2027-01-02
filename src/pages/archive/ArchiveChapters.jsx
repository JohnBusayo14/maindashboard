// pages/archive/ArchiveChapters.jsx
// ─────────────────────────────────────────────────────────────────────────────
// GOFAMINT Archive › Books › one book: its chapters, in order. Write, edit,
// reorder (drag a row, or the arrows) and delete chapters. A chapter is a
// title, an optional key verse, the text (same formatting toolbar as lessons:
// bold, italic, underline, bullets) and optional discussion questions, with
// versions in other languages. API: /api/admin/archive/books/:id/chapters.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Plus, Pencil, Trash2, GripVertical, ChevronUp, ChevronDown, FileText, Eye, EyeOff, MoreHorizontal,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import PageHeader, { Page } from '../../components/ui/PageHeader.jsx';
import Menu, { MenuItem, MenuSeparator } from '../../components/ui/Menu.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { SkeletonRows } from '../../components/ui/Skeleton.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
import { useCrumb } from '../../components/ui/Breadcrumbs.jsx';
import RichTextarea from '../../components/RichTextarea.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { BookForm, Cover, naira } from './ArchiveBooks.jsx';
import { LANGS } from '../../constants.js';

const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
const langName = (c) => LANGS.find((l) => l.code === c)?.label || c;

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
  const ready = form.title.trim() && form.body.trim();

  async function save(e) {
    e?.preventDefault();
    if (!ready) return;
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
    } catch (err) {
      toast.error(err.message || 'The chapter could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open
      size="2xl"
      onClose={onClose}
      title={isNew ? `New chapter ${position}` : `Chapter ${position}: ${initial.title}`}
      sub={`${words(form.body).toLocaleString()} words${ready ? '' : '. A chapter needs a title and its text.'}`}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="chapter-form" className="btn-primary" disabled={saving || !ready}>
            {saving ? 'Saving…' : isNew ? 'Add chapter' : 'Save chapter'}
          </button>
        </>
      )}
    >
      <form id="chapter-form" onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_260px]">
          <div>
            <label htmlFor="ch-title" className="label">Chapter title</label>
            <input id="ch-title" className="input" value={form.title} onChange={set('title')} placeholder="Why we witness" />
          </div>
          <div>
            <label htmlFor="ch-verse" className="label">Key verse <span className="font-normal text-zinc-500">(optional)</span></label>
            <input id="ch-verse" className="input" value={form.key_verse} onChange={set('key_verse')} placeholder="Mark 16:15" />
          </div>
        </div>
        <div>
          <label htmlFor="ch-body" className="label">Text</label>
          <RichTextarea id="ch-body" value={form.body} onChange={set('body')} className="min-h-[340px]"
            placeholder="Write or paste the chapter. Leave a blank line between paragraphs." />
        </div>
        <div>
          <label htmlFor="ch-questions" className="label">Discussion questions <span className="font-normal text-zinc-500">(optional)</span></label>
          <textarea id="ch-questions" className="input min-h-[80px]" value={form.questions} onChange={set('questions')} placeholder="One question per line" />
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
      </form>
    </Sheet>
  );
}

export default function ArchiveChapters() {
  const { bookId } = useParams();
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [book, setBook] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // {} = new
  const [editingBook, setEditingBook] = useState(false);
  const [dragFrom, setDragFrom] = useState(null);
  const [dragOver, setDragOver] = useState(null);

  useCrumb(book?.title);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, c, cats] = await Promise.all([
        req(`/api/admin/archive/books/${bookId}`),
        req(`/api/admin/archive/books/${bookId}/chapters`),
        req('/api/admin/archive/categories').catch(() => []),
      ]);
      setBook(b);
      setChapters(Array.isArray(c) ? c : []);
      setCategories(Array.isArray(cats) ? cats : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The book could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req, bookId]);
  useEffect(() => { load(); }, [load]);

  async function saveOrder(next) {
    const before = chapters;
    setChapters(next.map((c, i) => ({ ...c, position: i + 1 })));
    try {
      await req(`/api/admin/archive/books/${bookId}/chapters/order`, 'PUT', { numbers: next.map((c) => c.number) });
    } catch (e) {
      setChapters(before);
      toast.error(e.message || 'The new order could not be saved.');
    }
  }
  const move = (from, to) => {
    if (to < 0 || to >= chapters.length || from === to) return;
    const next = chapters.slice();
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    saveOrder(next);
  };

  async function remove(c) {
    const ok = await confirm({
      title: `Delete the chapter “${c.title}”?`,
      message: 'It leaves the app. The other chapters keep their order.',
      confirmLabel: 'Delete chapter', irreversible: true,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/archive/books/${bookId}/chapters/${c.number}`, 'DELETE');
      toast.success('Chapter deleted.');
      load();
    } catch (e) { toast.error(e.message || 'The chapter could not be deleted.'); }
  }

  async function togglePublish() {
    const next = book.status === 'published' ? 'draft' : 'published';
    try {
      await req(`/api/admin/archive/books/${bookId}`, 'PUT', { status: next });
      toast.success(next === 'published' ? 'The book is live in the app.' : 'The book is hidden from the app.');
      load();
    } catch (e) { toast.error(e.message || 'The book could not be changed.'); }
  }

  const total = chapters.reduce((n, c) => n + words(c.body), 0);
  const paid = Number(book?.price_kobo) > 0;
  const live = book?.status === 'published';

  if (error && !book) {
    return (
      <Page>
        <PageHeader title="Archive book" />
        <div className="card"><EmptyState tone="error" title="The book could not be loaded" description={error}
          action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} /></div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-4">
          <Cover book={book} className="h-16 w-12 text-2xl" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{book?.title || 'Loading…'}</h1>
            {book && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-zinc-500">
                <StatusBadge status={book.status}>{live ? 'Published' : 'Draft'}</StatusBadge>
                <span>{paid ? `${naira(book.price_kobo)} for ${book.days} days` : 'Free'}</span>
                {book.category_name && <span>{book.category_name}</span>}
                <span className="tabular">{chapters.length} chapter{chapters.length === 1 ? '' : 's'}, {total.toLocaleString()} words</span>
              </div>
            )}
          </div>
        </div>
        {book && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost" onClick={() => setEditingBook(true)}><Pencil className="h-4 w-4" /> Edit details</button>
            <button type="button" className="btn-ghost" onClick={togglePublish} disabled={!live && !chapters.length}
              title={!live && !chapters.length ? 'Write a chapter first' : undefined}>
              {live ? <><EyeOff className="h-4 w-4" /> Unpublish</> : <><Eye className="h-4 w-4" /> Publish</>}
            </button>
            <button type="button" className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add chapter</button>
          </div>
        )}
      </div>

      {paid && chapters.length > 0 && (
        <p className="mb-4 rounded-md border border-violet-200 bg-violet-50 px-4 py-2.5 text-[13px] text-violet-800">
          Chapter 1 is a free preview. Readers unlock the rest for {naira(book.price_kobo)}.
        </p>
      )}

      <div className="card overflow-hidden">
        {loading && !chapters.length ? <SkeletonRows rows={4} cols={3} /> : chapters.length === 0 ? (
          <EmptyState icon={FileText} title="No chapters yet" description="Add the first chapter, then publish the book."
            action={<button type="button" className="btn-primary btn-sm" onClick={() => setEditing({})}><Plus className="h-3.5 w-3.5" /> Add chapter</button>} />
        ) : (
          <ol className="divide-y divide-zinc-200" aria-label="Chapters, in reading order">
            {chapters.map((c, i) => {
              const langs = Object.keys(c.translations || {});
              return (
                <li
                  key={c.number}
                  draggable
                  onDragStart={() => setDragFrom(i)}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(i); }}
                  onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                  onDrop={(e) => { e.preventDefault(); if (dragFrom != null) move(dragFrom, i); setDragFrom(null); setDragOver(null); }}
                  className={`flex items-center gap-3 px-4 py-3 ${dragOver === i && dragFrom !== i ? 'bg-brand-50' : ''} ${dragFrom === i ? 'opacity-50' : ''}`}
                >
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-400" aria-hidden="true" />
                  <span className="w-6 shrink-0 text-right text-[13px] tabular text-zinc-500">{i + 1}</span>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditing({ ...c, position: i + 1 })}>
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-ink">{c.title}</span>
                      {paid && i === 0 && <StatusBadge tone="success">Free preview</StatusBadge>}
                    </div>
                    <div className="truncate text-[13px] text-zinc-500">
                      {[c.key_verse, `${words(c.body).toLocaleString()} words`,
                        c.questions?.length ? `${c.questions.length} question${c.questions.length === 1 ? '' : 's'}` : null,
                        langs.length ? `In ${langs.map(langName).join(', ')}` : null].filter(Boolean).join('. ')}
                    </div>
                  </button>
                  <div className="flex items-center">
                    <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move chapter ${i + 1} up`}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30"><ChevronUp className="h-4 w-4" /></button>
                    <button type="button" onClick={() => move(i, i + 1)} disabled={i === chapters.length - 1} aria-label={`Move chapter ${i + 1} down`}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30"><ChevronDown className="h-4 w-4" /></button>
                    <Menu label={`Actions for chapter ${i + 1}`} trigger={(p) => (
                      <button {...p} aria-label={`Actions for chapter ${i + 1}`} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink">
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    )}>
                      <MenuItem icon={Pencil} onSelect={() => setEditing({ ...c, position: i + 1 })}>Edit</MenuItem>
                      <MenuSeparator />
                      <MenuItem icon={Trash2} danger onSelect={() => remove(c)}>Delete</MenuItem>
                    </Menu>
                  </div>
                </li>
              );
            })}
          </ol>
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

      {editingBook && book && (
        <BookForm initial={book} categories={categories} req={req} toast={toast}
          onClose={() => setEditingBook(false)} onSaved={() => { setEditingBook(false); load(); }} />
      )}
    </Page>
  );
}
