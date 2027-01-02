// pages/courses/Courses.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Church Courses › Courses. Every course uses one template (the form below):
// title, category, instructor, description, thumbnail, length, status, and
// versions of its title and blurb in other languages. A row opens the course's
// lessons (CourseLessons.jsx). Courses are free in the app.
// API: /api/admin/courses (backend routes/courses.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Plus, Pencil, Trash2, Eye, EyeOff, ListOrdered } from 'lucide-react';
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
import { bookSlug as courseSlug } from '../archive/ArchiveBooks.jsx';

const ACCENTS = [
  ['#2F5FE3', 'Blue'], ['#7C3AED', 'Violet'], ['#059669', 'Green'],
  ['#DC2626', 'Red'], ['#F59E0B', 'Amber'], ['#0F172A', 'Slate'],
];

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

export function Thumb({ course, className = 'h-10 w-14 text-lg' }) {
  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md ${className}`} aria-hidden="true"
      style={{ background: course?.thumbnail_url ? `center/cover url(${course.thumbnail_url})` : (course?.accent_color || '#2F5FE3') }}>
      {!course?.thumbnail_url && (course?.cover_emoji || '🎓')}
    </div>
  );
}

export function CourseForm({ initial, categories, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState(() => formOf(initial));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: v, ...(k === 'title' && !slugTouched ? { slug: courseSlug(v) } : {}) }));
  };

  async function save(e) {
    e?.preventDefault();
    if (!form.title.trim()) return;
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
      toast.error(err.message || 'The course could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p id={`co-err-${k}`} className="mt-1 text-[12px] font-medium text-red-600">{errors[k]}</p> : null);
  const inv = (k) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `co-err-${k}` } : {});

  return (
    <Sheet
      open
      size="2xl"
      onClose={onClose}
      title={isNew ? 'New course' : initial.title}
      sub={isNew ? 'A new course starts as a draft. Add its lessons, then publish it.' : 'A draft stays out of the app.'}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="course-form" className="btn-primary" disabled={saving || !form.title.trim()}>
            {saving ? 'Saving…' : isNew ? 'Create course' : 'Save course'}
          </button>
        </>
      )}
    >
      <form id="course-form" onSubmit={save} className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="co-title" className="label">Title</label>
              <input id="co-title" className="input" value={form.title} onChange={set('title')} placeholder="Foundation Class" {...inv('title')} />
              <Err k="title" />
            </div>
            <div>
              <label htmlFor="co-slug" className="label">Course ID</label>
              <input id="co-slug" className="input font-mono text-[13px] disabled:bg-zinc-50 disabled:text-zinc-500"
                value={form.slug} disabled={!isNew} {...inv('slug')}
                onChange={(e) => { setSlugTouched(true); set('slug')(courseSlug(e.target.value)); }} />
              <p className="mt-1 text-[12px] text-zinc-500">{isNew ? 'Part of the course’s link. It can’t change after you create the course.' : 'Set when the course was created.'}</p>
              <Err k="slug" />
            </div>
            <div>
              <label htmlFor="co-category" className="label">Category</label>
              <select id="co-category" className="input" value={form.category_id} onChange={set('category_id')} {...inv('category_id')}>
                <option value="">No category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (hidden)'}</option>)}
              </select>
              <Err k="category_id" />
            </div>
            <div>
              <label htmlFor="co-instructor" className="label">Instructor</label>
              <input id="co-instructor" className="input" value={form.instructor} onChange={set('instructor')} placeholder="Pastor A. Adeyemi" />
            </div>
            <div>
              <label htmlFor="co-length" className="label">Length in minutes <span className="font-normal text-zinc-500">(optional)</span></label>
              <input id="co-length" className="input tabular" inputMode="numeric" value={form.duration_minutes} onChange={set('duration_minutes')}
                placeholder="Empty adds up the lessons" {...inv('duration_minutes')} />
              <Err k="duration_minutes" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="co-subtitle" className="label">Subtitle</label>
              <input id="co-subtitle" className="input" value={form.subtitle} onChange={set('subtitle')} placeholder="One line under the title" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="co-description" className="label">Description</label>
              <textarea id="co-description" className="input min-h-[110px]" value={form.description} onChange={set('description')}
                placeholder="What members will learn. Shown on the course page." />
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
            <div className="flex h-32 items-center justify-center text-5xl" aria-hidden="true"
              style={{ background: form.thumbnail_url ? `center/cover url(${form.thumbnail_url})` : form.accent_color }}>
              {!form.thumbnail_url && <span>{form.cover_emoji || '🎓'}</span>}
            </div>
            <div className="p-3">
              <div className="truncate text-sm font-medium text-ink">{form.title || 'Course title'}</div>
              <div className="truncate text-[12px] text-zinc-500">{form.instructor || 'Instructor'}</div>
            </div>
          </div>
          <div>
            <label htmlFor="co-thumb" className="label">Thumbnail image link</label>
            <input id="co-thumb" className="input" type="url" value={form.thumbnail_url} onChange={set('thumbnail_url')} placeholder="https://…" {...inv('thumbnail_url')} />
            <Err k="thumbnail_url" />
          </div>
          <div className="grid grid-cols-[72px_1fr] gap-3">
            <div>
              <label htmlFor="co-emoji" className="label">Emoji</label>
              <input id="co-emoji" className="input text-center" value={form.cover_emoji} onChange={set('cover_emoji')} />
            </div>
            <fieldset>
              <legend className="label">Colour</legend>
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Thumbnail colour">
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
          {!isNew && (
            <div>
              <label htmlFor="co-status" className="label">Status</label>
              <select id="co-status" className="input" value={form.status} onChange={set('status')} {...inv('status')}>
                <option value="draft">Draft, hidden from the app</option>
                <option value="published">Published</option>
              </select>
              <Err k="status" />
            </div>
          )}
        </div>
      </form>
    </Sheet>
  );
}

export default function Courses() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null); // {} = new

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, k] = await Promise.all([req('/api/admin/courses'), req('/api/admin/courses/categories')]);
      setCourses(Array.isArray(c) ? c : []);
      setCategories(Array.isArray(k) ? k : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The courses could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => courses.filter((c) => (!cat || String(c.category_id) === cat) && (!status || c.status === status)),
    [courses, cat, status]);

  async function togglePublish(c) {
    const next = c.status === 'published' ? 'draft' : 'published';
    if (next === 'published' && !c.lessons) {
      toast.error('Add at least one lesson before you publish the course.');
      return;
    }
    try {
      await req(`/api/admin/courses/${c.id}`, 'PUT', { status: next });
      toast.success(next === 'published' ? `“${c.title}” is live in the app.` : `“${c.title}” is hidden from the app.`);
      load();
    } catch (e) { toast.error(e.message || 'The course could not be changed.'); }
  }

  async function remove(c) {
    const ok = await confirm({
      title: `Delete “${c.title}”?`,
      message: `The course, its ${c.lessons} lesson${c.lessons === 1 ? '' : 's'} and ${c.learners} member${c.learners === 1 ? '’s' : 's’'} progress are deleted. To hide it for now instead, set it back to Draft.`,
      confirmLabel: 'Delete course', irreversible: true, typeToConfirm: c.slug,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/courses/${c.id}`, 'DELETE');
      toast.success(`“${c.title}” deleted.`);
      load();
    } catch (e) { toast.error(e.message || 'The course could not be deleted.'); }
  }

  const published = courses.filter((c) => c.status === 'published').length;

  const columns = [
    { id: 'title', header: 'Course', hideable: false, sortValue: (c) => c.title,
      cell: (c) => (
        <div className="flex min-w-0 items-center gap-3">
          <Thumb course={c} />
          <div className="min-w-0">
            <div className="truncate font-medium text-ink">{c.title}</div>
            <div className="truncate text-[12px] text-zinc-500">{c.instructor || c.slug}</div>
          </div>
        </div>
      ) },
    { id: 'category', header: 'Category', hideBelow: 'md', sortValue: (c) => c.category_name || '',
      cell: (c) => c.category_name || <span className="text-zinc-400">None</span> },
    { id: 'lessons', header: 'Lessons', align: 'right', hideBelow: 'sm', sortValue: (c) => c.lessons || 0, cell: (c) => c.lessons },
    { id: 'length', header: 'Length', align: 'right', hideBelow: 'lg', sortValue: (c) => Number(c.duration_minutes) || 0,
      cell: (c) => minutes(c.duration_minutes) },
    { id: 'learners', header: 'Learners', align: 'right', hideBelow: 'lg', sortValue: (c) => c.learners || 0, cell: (c) => c.learners },
    { id: 'status', header: 'Status', sortValue: (c) => c.status,
      cell: (c) => <StatusBadge status={c.status}>{c.status === 'published' ? 'Published' : 'Draft'}</StatusBadge> },
  ];

  return (
    <Page>
      <SectionHeader base="/courses" title="Courses"
        description={`${courses.length} course${courses.length === 1 ? '' : 's'}, ${published} published. Create a course, add its lessons, then publish it.`}
        actions={<button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New course</button>} />

      <DataTable label="Courses" columns={columns} rows={shown} loading={loading} error={error} onRetry={load}
        searchText={(c) => [c.title, c.instructor, c.slug].join(' ')} searchPlaceholder="Search title or instructor"
        storageKey="courses" initialSort={{ id: 'title', dir: 'asc' }}
        filters={<>
          <label htmlFor="co-filter-cat" className="sr-only">Category</label>
          <select id="co-filter-cat" className="input h-8 w-auto py-0 text-[13px]" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Segmented label="Status" value={status} onChange={setStatus} options={[
            { value: '', label: 'All', count: courses.length },
            { value: 'published', label: 'Published', count: published },
            { value: 'draft', label: 'Drafts', count: courses.length - published },
          ]} />
        </>}
        onRowClick={(c) => navigate(`/courses/lessons/${c.id}`)}
        rowActions={(c) => [
          { label: 'Lessons', icon: ListOrdered, to: `/courses/lessons/${c.id}` },
          { label: 'Edit details', icon: Pencil, onSelect: () => setEditing(c) },
          c.status === 'published'
            ? { label: 'Unpublish', icon: EyeOff, onSelect: () => togglePublish(c) }
            : { label: 'Publish', icon: Eye, onSelect: () => togglePublish(c) },
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(c) },
        ]}
        empty={courses.length
          ? { icon: GraduationCap, title: 'No courses match', description: 'Change the search or the filters.' }
          : { icon: GraduationCap, title: 'No courses yet', description: 'Create a course, then add its lessons.',
              action: <button type="button" onClick={() => setEditing({})} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New course</button> }} />

      {editing && (
        <CourseForm
          initial={editing.id ? editing : null}
          categories={categories}
          req={req}
          toast={toast}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => { setEditing(null); if (isNew && saved?.id) navigate(`/courses/lessons/${saved.id}`); else load(); }}
        />
      )}
    </Page>
  );
}
