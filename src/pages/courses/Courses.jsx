// pages/courses/Courses.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Church Courses › Courses. Every course uses one template (the form below):
// title, category, instructor, description, thumbnail, length, status, and
// Yoruba / Igbo / Hausa versions of its title and blurb. "Lessons" opens the
// lesson editor (CourseLessons.jsx). Courses are free in the app.
// API: /api/admin/courses (backend routes/courses.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap, Plus, RefreshCcw, Search, Pencil, Trash2, Eye, EyeOff, ListOrdered,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { bookSlug as courseSlug } from '../archive/ArchiveBooks.jsx';

const ACCENTS = ['#2F5FE3', '#7C3AED', '#059669', '#DC2626', '#F59E0B', '#0F172A'];

/** "1 h 30 min" from minutes. */
export const minutes = (m) => {
  const n = Number(m) || 0;
  if (!n) return '—';
  const h = Math.floor(n / 60);
  return h ? `${h} h${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`;
};

const EMPTY = {
  title: '', slug: '', subtitle: '', instructor: '', category_id: '', description: '',
  thumbnail_url: '', cover_emoji: '🎓', accent_color: '#2F5FE3', duration_minutes: '', status: 'draft', translations: {},
};
const formOf = (c) => (c ? {
  ...EMPTY,
  ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v ?? ''])),
  category_id: c.category_id ?? '',
  translations: c.translations || {},
} : { ...EMPTY });

function CourseForm({ initial, categories, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState(() => formOf(initial));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: v, ...(k === 'title' && !slugTouched ? { slug: courseSlug(v) } : {}) }));
  };

  async function save() {
    setSaving(true);
    setErrors({});
    const body = {
      title: form.title, subtitle: form.subtitle, instructor: form.instructor, description: form.description,
      category_id: form.category_id === '' ? null : Number(form.category_id),
      thumbnail_url: form.thumbnail_url, cover_emoji: form.cover_emoji, accent_color: form.accent_color,
      duration_minutes: form.duration_minutes === '' ? null : Number(form.duration_minutes),
      translations: compactTranslations(form.translations),
      ...(isNew ? { slug: form.slug } : { status: form.status }),
    };
    try {
      const saved = isNew
        ? await req('/api/admin/courses', 'POST', body)
        : await req(`/api/admin/courses/${initial.id}`, 'PUT', body);
      toast.success(isNew ? `“${saved.title}” created. Add its lessons next.` : 'Course saved.');
      onSaved(saved, isNew);
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message || 'Could not save the course.');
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
      title={isNew ? 'New course' : `Edit “${initial.title}”`}
      sub={isNew ? 'A new course is a draft. Add its lessons, then publish it.' : 'Drafts are hidden from the app.'}
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.title.trim()}>
            {saving ? 'Saving…' : isNew ? 'Create course' : 'Save'}
          </button>
        </>
      )}
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Title</label>
              <input className="input" value={form.title} onChange={set('title')} placeholder="e.g. Foundation Class" />
              <Err k="title" />
            </div>
            <div>
              <label className="label">Course id</label>
              <input
                className="input font-mono text-[13px] disabled:bg-zinc-50 disabled:text-zinc-500"
                value={form.slug} disabled={!isNew}
                onChange={(e) => { setSlugTouched(true); set('slug')(courseSlug(e.target.value)); }}
              />
              <p className="mt-1 text-xs text-zinc-500">{isNew ? 'Part of the course’s link. Can’t be changed later.' : 'Fixed after creation.'}</p>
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
              <label className="label">Instructor</label>
              <input className="input" value={form.instructor} onChange={set('instructor')} placeholder="e.g. Pastor A. Adeyemi" />
            </div>
            <div>
              <label className="label">Length in minutes (optional)</label>
              <input className="input" inputMode="numeric" value={form.duration_minutes} onChange={set('duration_minutes')} placeholder="Leave empty to add up the lessons" />
              <Err k="duration_minutes" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Subtitle</label>
              <input className="input" value={form.subtitle} onChange={set('subtitle')} placeholder="One line under the title" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Description</label>
              <textarea className="input min-h-[110px]" value={form.description} onChange={set('description')} placeholder="What members will learn. Shown on the course page." />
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
          <div className="overflow-hidden rounded-xl ring-1 ring-zinc-200">
            <div className="flex h-32 items-center justify-center text-5xl" style={{ background: form.thumbnail_url ? `center/cover url(${form.thumbnail_url})` : form.accent_color }}>
              {!form.thumbnail_url && <span>{form.cover_emoji || '🎓'}</span>}
            </div>
            <div className="p-3">
              <div className="truncate text-sm font-semibold text-ink">{form.title || 'Course title'}</div>
              <div className="truncate text-xs text-zinc-500">{form.instructor || 'Instructor'}</div>
            </div>
          </div>
          <div>
            <label className="label">Thumbnail image link</label>
            <input className="input" value={form.thumbnail_url} onChange={set('thumbnail_url')} placeholder="https://…" />
            <Err k="thumbnail_url" />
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
          {!isNew && (
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={set('status')}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published</option>
              </select>
              <Err k="status" />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function Courses() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [courses, setCourses] = useState([]);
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
      const [c, k] = await Promise.all([req('/api/admin/courses'), req('/api/admin/courses/categories')]);
      setCourses(Array.isArray(c) ? c : []);
      setCategories(Array.isArray(k) ? k : []);
    } catch (e) {
      toast.error(e.message || 'Could not load the courses.');
    } finally {
      setLoading(false);
    }
  }, [req, toast]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return courses.filter((c) => (!cat || String(c.category_id) === cat)
      && (!status || c.status === status)
      && (!term || [c.title, c.instructor, c.slug].join(' ').toLowerCase().includes(term)));
  }, [courses, q, cat, status]);

  async function togglePublish(c) {
    const next = c.status === 'published' ? 'draft' : 'published';
    if (next === 'published' && !c.lessons) {
      toast.error('Add at least one lesson before publishing.');
      return;
    }
    try {
      await req(`/api/admin/courses/${c.id}`, 'PUT', { status: next });
      toast.success(next === 'published' ? `“${c.title}” is live in the app.` : `“${c.title}” is hidden.`);
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function remove() {
    try {
      await req(`/api/admin/courses/${deleting.id}`, 'DELETE');
      toast.success('Course deleted.');
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); }
  }

  const published = courses.filter((c) => c.status === 'published').length;

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Church Courses</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Courses</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            {courses.length} course{courses.length === 1 ? '' : 's'}, {published} published. Create a course, add its lessons, then publish it.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New course</button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title or instructor" />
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
        {loading && !courses.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : shown.length === 0 ? (
          <div className="py-16 text-center">
            <GraduationCap className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">{courses.length ? 'No courses match' : 'No courses yet'}</div>
            <div className="mt-1 text-xs text-zinc-500">{courses.length ? 'Change the search or filters.' : 'Create the first one with “New course”.'}</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular">
              <thead className="bg-zinc-25">
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5">Course</th>
                  <th className="px-5 py-2.5">Category</th>
                  <th className="px-5 py-2.5 text-right">Lessons</th>
                  <th className="px-5 py-2.5 text-right">Length</th>
                  <th className="px-5 py-2.5 text-right">Learners</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {shown.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-25">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md text-lg"
                          style={{ background: c.thumbnail_url ? `center/cover url(${c.thumbnail_url})` : (c.accent_color || '#2F5FE3') }}>
                          {!c.thumbnail_url && (c.cover_emoji || '🎓')}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{c.title}</div>
                          <div className="truncate text-xs text-zinc-500">{c.instructor || c.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-2.5 text-zinc-600">{c.category_name || <span className="text-zinc-400">—</span>}</td>
                    <td className="px-5 py-2.5 text-right">{c.lessons}</td>
                    <td className="px-5 py-2.5 text-right text-zinc-600">{minutes(c.duration_minutes)}</td>
                    <td className="px-5 py-2.5 text-right">{c.learners}</td>
                    <td className="px-5 py-2.5">
                      {c.status === 'published' ? <Badge variant="blue">Published</Badge> : <Badge variant="amber">Draft</Badge>}
                    </td>
                    <td className="px-5 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/courses/lessons/${c.id}`} className="btn-soft px-2.5 py-1.5 text-xs"><ListOrdered className="h-3.5 w-3.5" /> Lessons</Link>
                        <button onClick={() => togglePublish(c)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title={c.status === 'published' ? 'Unpublish' : 'Publish'}>
                          {c.status === 'published' ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button onClick={() => setEditing(c)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setDeleting(c)} className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 className="h-4 w-4" /></button>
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
        <CourseForm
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
        title="Delete this course?"
        sub={deleting ? `“${deleting.title}”, its ${deleting.lessons} lesson(s) and ${deleting.learners} member(s)’ progress will be removed. This can’t be undone.` : ''}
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
