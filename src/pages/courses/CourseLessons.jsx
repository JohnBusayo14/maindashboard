// pages/courses/CourseLessons.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Church Courses › Lessons. /courses/lessons picks a course; /courses/lessons/:id
// lists its lessons: write, edit, reorder (drag a row, or the arrows), delete.
// A lesson is a title, a length, the text (same formatting toolbar as the
// other books: bold, italic, underline, bullets), an optional video (from the
// Video Library, or an outside https link such as YouTube) and an optional PDF
// link, with versions of the title and text in other languages.
// API: /api/admin/courses/:id/lessons, /api/admin/courses/videos.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus, Pencil, Trash2, GripVertical, ChevronUp, ChevronDown, FileText, Eye, EyeOff,
  Clapperboard, Link2, FileDown, GraduationCap, MoreHorizontal, Check,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import PageHeader, { Page } from '../../components/ui/PageHeader.jsx';
import SectionHeader from '../../components/ui/SectionHeader.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import Menu, { MenuItem, MenuSeparator } from '../../components/ui/Menu.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { SkeletonRows } from '../../components/ui/Skeleton.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
import { useCrumb } from '../../components/ui/Breadcrumbs.jsx';
import RichTextarea from '../../components/RichTextarea.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { CourseForm, Thumb, minutes } from './Courses.jsx';
import { LANGS } from '../../constants.js';

const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
const clock = (sec) => (sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '');
const langName = (c) => LANGS.find((l) => l.code === c)?.label || c;

function LessonForm({ courseId, initial, position, videos, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState({
    title: initial?.title || '',
    duration_minutes: initial?.duration_minutes ?? '',
    body: initial?.body || '',
    source: initial?.video_id ? 'library' : initial?.video_url ? 'link' : 'none',
    video_id: initial?.video_id || '',
    video_url: initial?.video_url || '',
    pdf_url: initial?.pdf_url || '',
    translations: initial?.translations || {},
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [find, setFind] = useState('');
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  const found = useMemo(() => {
    const term = find.trim().toLowerCase();
    return videos.filter((v) => !term || `${v.title} ${v.category}`.toLowerCase().includes(term)).slice(0, 50);
  }, [videos, find]);
  const picked = videos.find((v) => v.id === form.video_id);

  const empty = !form.body.trim() && form.source === 'none' && !form.pdf_url.trim();
  const ready = form.title.trim() && !empty;

  async function save(e) {
    e?.preventDefault();
    if (!ready) return;
    setSaving(true);
    setErrors({});
    const body = {
      title: form.title,
      duration_minutes: form.duration_minutes === '' ? null : Number(form.duration_minutes),
      body: form.body,
      video_id: form.source === 'library' ? form.video_id || null : null,
      video_url: form.source === 'link' ? form.video_url : null,
      pdf_url: form.pdf_url,
      translations: compactTranslations(form.translations),
    };
    try {
      if (isNew) await req(`/api/admin/courses/${courseId}/lessons`, 'POST', body);
      else await req(`/api/admin/courses/${courseId}/lessons/${initial.id}`, 'PUT', body);
      toast.success(isNew ? 'Lesson added.' : 'Lesson saved.');
      onSaved();
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message || 'The lesson could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p id={`cl-err-${k}`} className="mt-1 text-[12px] font-medium text-red-600">{errors[k]}</p> : null);
  const inv = (k) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `cl-err-${k}` } : {});

  return (
    <Sheet
      open
      size="2xl"
      onClose={onClose}
      title={isNew ? `New lesson ${position}` : `Lesson ${position}: ${initial.title}`}
      sub={`${words(form.body).toLocaleString()} words${empty ? '. A lesson needs text, a video or a PDF.' : ''}`}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="course-lesson-form" className="btn-primary" disabled={saving || !ready}>
            {saving ? 'Saving…' : isNew ? 'Add lesson' : 'Save lesson'}
          </button>
        </>
      )}
    >
      <form id="course-lesson-form" onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_200px]">
          <div>
            <label htmlFor="cl-title" className="label">Lesson title</label>
            <input id="cl-title" className="input" value={form.title} onChange={set('title')} placeholder="Assurance of salvation" {...inv('title')} />
            <Err k="title" />
          </div>
          <div>
            <label htmlFor="cl-length" className="label">Length in minutes</label>
            <input id="cl-length" className="input tabular" inputMode="numeric" value={form.duration_minutes} onChange={set('duration_minutes')} placeholder="15" {...inv('duration_minutes')} />
            <Err k="duration_minutes" />
          </div>
        </div>

        <div>
          <label htmlFor="cl-body" className="label">Text</label>
          <RichTextarea id="cl-body" value={form.body} onChange={set('body')} className="min-h-[260px]"
            placeholder="Write or paste the lesson. Leave a blank line between paragraphs." />
        </div>

        <fieldset className="rounded-lg border border-zinc-200 p-3">
          <legend className="px-1 text-[13px] font-medium text-ink">Video <span className="font-normal text-zinc-500">(optional)</span></legend>
          <Segmented label="Video source" value={form.source} onChange={set('source')} options={[
            { value: 'none', label: 'No video' }, { value: 'library', label: 'From the Video library' }, { value: 'link', label: 'A link' },
          ]} />
          {form.source === 'library' && (
            <div className="mt-3 space-y-2">
              {picked && (
                <div className="flex items-center gap-2 rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-sm">
                  <Clapperboard className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  <span className="flex-1 truncate font-medium text-ink">{picked.title}</span>
                  {!picked.published && <StatusBadge tone="warning">Not published</StatusBadge>}
                  <span className="tabular text-[12px] text-zinc-500">{clock(picked.duration_seconds)}</span>
                </div>
              )}
              <label htmlFor="cl-find" className="sr-only">Search the Video library</label>
              <input id="cl-find" type="search" className="input" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search the Video library" />
              <div className="max-h-48 overflow-y-auto rounded-md border border-zinc-200 bg-raised" role="listbox" aria-label="Videos">
                {found.length === 0 ? <div className="p-3 text-[13px] text-zinc-500">No videos match.</div> : found.map((v) => {
                  const on = form.video_id === v.id;
                  return (
                    <button key={v.id} type="button" role="option" aria-selected={on} onClick={() => set('video_id')(v.id)}
                      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50 ${on ? 'bg-brand-50' : ''}`}>
                      <Check className={`h-3.5 w-3.5 shrink-0 ${on ? 'text-brand-600' : 'invisible'}`} aria-hidden="true" />
                      <span className="flex-1 truncate">{v.title}</span>
                      <span className="text-[12px] text-zinc-500">{v.category}</span>
                      {!v.published && <StatusBadge tone="warning">Draft</StatusBadge>}
                    </button>
                  );
                })}
              </div>
              <p className="text-[12px] text-zinc-500">Members watch it in the app’s player. A video that isn’t published stays hidden until it is.</p>
              <Err k="video_id" />
            </div>
          )}
          {form.source === 'link' && (
            <div className="mt-3">
              <label htmlFor="cl-video-url" className="sr-only">Video link</label>
              <input id="cl-video-url" type="url" className="input" value={form.video_url} onChange={set('video_url')} placeholder="https://youtu.be/…" {...inv('video_url')} />
              <p className="mt-1 text-[12px] text-zinc-500">Opens in the browser or the YouTube app.</p>
              <Err k="video_url" />
            </div>
          )}
        </fieldset>

        <div>
          <label htmlFor="cl-pdf" className="label">PDF link <span className="font-normal text-zinc-500">(optional)</span></label>
          <input id="cl-pdf" type="url" className="input" value={form.pdf_url} onChange={set('pdf_url')} placeholder="https://…/handout.pdf" {...inv('pdf_url')} />
          <p className="mt-1 text-[12px] text-zinc-500">A handout or workbook members can open from the lesson.</p>
          <Err k="pdf_url" />
        </div>

        <TranslationFields
          fields={[
            { key: 'title', label: 'Lesson title', type: 'text' },
            { key: 'body', label: 'Text', type: 'textarea', minH: 200, rows: 10 },
          ]}
          value={form.translations}
          onChange={(next) => setForm((f) => ({ ...f, translations: next }))}
          english={form}
        />
      </form>
    </Sheet>
  );
}

/** /courses/lessons without a course: pick one. */
function PickCourse({ req }) {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setLoading(true);
    req('/api/admin/courses').then((c) => { setCourses(Array.isArray(c) ? c : []); setError(''); })
      .catch((e) => setError(e.message || 'The courses could not be loaded.'))
      .finally(() => setLoading(false));
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const columns = [
    { id: 'title', header: 'Course', hideable: false, sortValue: (c) => c.title,
      cell: (c) => (
        <div className="flex min-w-0 items-center gap-3">
          <Thumb course={c} className="h-9 w-12 text-lg" />
          <div className="min-w-0">
            <div className="truncate font-medium text-ink">{c.title}</div>
            <div className="truncate text-[12px] text-zinc-500">{c.category_name || 'No category'}</div>
          </div>
        </div>
      ) },
    { id: 'lessons', header: 'Lessons', align: 'right', sortValue: (c) => c.lessons || 0, cell: (c) => c.lessons },
    { id: 'status', header: 'Status', hideBelow: 'sm', sortValue: (c) => c.status,
      cell: (c) => <StatusBadge status={c.status}>{c.status === 'published' ? 'Published' : 'Draft'}</StatusBadge> },
  ];

  return (
    <Page>
      <SectionHeader base="/courses" title="Lessons" description="Choose a course to write or reorder its lessons." />
      <DataTable label="Courses" columns={columns} rows={courses} loading={loading} error={error} onRetry={load}
        searchText={(c) => `${c.title} ${c.instructor || ''}`} searchPlaceholder="Search courses" storageKey="course-pick"
        initialSort={{ id: 'title', dir: 'asc' }}
        onRowClick={(c) => navigate(`/courses/lessons/${c.id}`)}
        empty={{ icon: GraduationCap, title: 'No courses yet', description: 'Create a course first, then write its lessons here.',
          action: <button type="button" className="btn-primary btn-sm" onClick={() => navigate('/courses')}>Go to Courses</button> }} />
    </Page>
  );
}

export default function CourseLessons() {
  const { courseId } = useParams();
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // {} = new
  const [editingCourse, setEditingCourse] = useState(false);
  const [dragFrom, setDragFrom] = useState(null);
  const [dragOver, setDragOver] = useState(null);

  useCrumb(courseId ? course?.title : undefined);

  const load = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const [c, l, v, k] = await Promise.all([
        req(`/api/admin/courses/${courseId}`),
        req(`/api/admin/courses/${courseId}/lessons`),
        req('/api/admin/courses/videos').catch(() => []),
        req('/api/admin/courses/categories').catch(() => []),
      ]);
      setCourse(c);
      setLessons(Array.isArray(l) ? l : []);
      setVideos(Array.isArray(v) ? v : []);
      setCategories(Array.isArray(k) ? k : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The course could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req, courseId]);
  useEffect(() => { load(); }, [load]);

  if (!courseId) return <PickCourse req={req} />;

  async function saveOrder(next) {
    const before = lessons;
    setLessons(next);
    try {
      await req(`/api/admin/courses/${courseId}/lessons/order`, 'PUT', { ids: next.map((l) => l.id) });
    } catch (e) {
      setLessons(before);
      toast.error(e.message || 'The new order could not be saved.');
    }
  }
  const move = (from, to) => {
    if (to < 0 || to >= lessons.length || from === to) return;
    const next = lessons.slice();
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    saveOrder(next);
  };

  async function remove(l) {
    const last = lessons.length === 1 && course?.status === 'published';
    const ok = await confirm({
      title: `Delete the lesson “${l.title}”?`,
      message: `The lesson and members’ progress on it are deleted. The other lessons keep their order.${last ? ' It is the last lesson, so the course becomes a draft again.' : ''}`,
      confirmLabel: 'Delete lesson', irreversible: true,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/courses/${courseId}/lessons/${l.id}`, 'DELETE');
      toast.success(last ? 'Lesson deleted. The course has no lessons left, so it is a draft again.' : 'Lesson deleted.');
      load();
    } catch (e) { toast.error(e.message || 'The lesson could not be deleted.'); }
  }

  async function togglePublish() {
    const next = course.status === 'published' ? 'draft' : 'published';
    try {
      await req(`/api/admin/courses/${courseId}`, 'PUT', { status: next });
      toast.success(next === 'published' ? 'The course is live in the app.' : 'The course is hidden from the app.');
      load();
    } catch (e) { toast.error(e.message || 'The course could not be changed.'); }
  }

  const total = lessons.reduce((n, l) => n + (Number(l.duration_minutes) || 0), 0);
  const live = course?.status === 'published';

  if (error && !course) {
    return (
      <Page>
        <PageHeader title="Course" />
        <div className="card"><EmptyState tone="error" title="The course could not be loaded" description={error}
          action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} /></div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-4">
          <Thumb course={course} className="h-14 w-20 text-2xl" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{course?.title || 'Loading…'}</h1>
            {course && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-zinc-500">
                <StatusBadge status={course.status}>{live ? 'Published' : 'Draft'}</StatusBadge>
                {course.category_name && <span>{course.category_name}</span>}
                <span className="tabular">{lessons.length} lesson{lessons.length === 1 ? '' : 's'}{(course.duration_minutes || total) ? `, ${minutes(course.duration_minutes || total)}` : ''}</span>
                {course.learners ? <span className="tabular">{course.learners} learner{course.learners === 1 ? '' : 's'}</span> : null}
              </div>
            )}
          </div>
        </div>
        {course && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost" onClick={() => setEditingCourse(true)}><Pencil className="h-4 w-4" /> Edit details</button>
            <button type="button" className="btn-ghost" onClick={togglePublish} disabled={!live && !lessons.length}
              title={!live && !lessons.length ? 'Add a lesson first' : undefined}>
              {live ? <><EyeOff className="h-4 w-4" /> Unpublish</> : <><Eye className="h-4 w-4" /> Publish</>}
            </button>
            <button type="button" className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add lesson</button>
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        {loading && !lessons.length ? <SkeletonRows rows={4} cols={3} /> : lessons.length === 0 ? (
          <EmptyState icon={FileText} title="No lessons yet" description="Add the first lesson, then publish the course."
            action={<button type="button" className="btn-primary btn-sm" onClick={() => setEditing({})}><Plus className="h-3.5 w-3.5" /> Add lesson</button>} />
        ) : (
          <ol className="divide-y divide-zinc-200" aria-label="Lessons, in order">
            {lessons.map((l, i) => {
              const langs = Object.keys(l.translations || {});
              return (
                <li
                  key={l.id}
                  draggable
                  onDragStart={() => setDragFrom(i)}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(i); }}
                  onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                  onDrop={(e) => { e.preventDefault(); if (dragFrom != null) move(dragFrom, i); setDragFrom(null); setDragOver(null); }}
                  className={`flex items-center gap-3 px-4 py-3 ${dragOver === i && dragFrom !== i ? 'bg-brand-50' : ''} ${dragFrom === i ? 'opacity-50' : ''}`}
                >
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-400" aria-hidden="true" />
                  <span className="w-6 shrink-0 text-right text-[13px] tabular text-zinc-500">{i + 1}</span>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditing({ ...l, position: i + 1 })}>
                    <div className="truncate font-medium text-ink">{l.title}</div>
                    <div className="truncate text-[13px] text-zinc-500">
                      {[l.duration_minutes ? `${l.duration_minutes} min` : null, `${words(l.body).toLocaleString()} words`,
                        l.completions ? `${l.completions} completed` : null,
                        langs.length ? `In ${langs.map(langName).join(', ')}` : null].filter(Boolean).join('. ')}
                    </div>
                  </button>
                  <div className="hidden items-center gap-1.5 sm:flex">
                    {l.video_id && (
                      <StatusBadge tone={l.video_published ? 'info' : 'warning'} dot={false}>
                        <Clapperboard className="h-3 w-3" aria-hidden="true" />{l.video_published ? 'Video' : 'Video not published'}
                      </StatusBadge>
                    )}
                    {l.video_url && <StatusBadge tone="neutral" dot={false}><Link2 className="h-3 w-3" aria-hidden="true" />Link</StatusBadge>}
                    {l.pdf_url && <StatusBadge tone="neutral" dot={false}><FileDown className="h-3 w-3" aria-hidden="true" />PDF</StatusBadge>}
                  </div>
                  <div className="flex items-center">
                    <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move lesson ${i + 1} up`}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30"><ChevronUp className="h-4 w-4" /></button>
                    <button type="button" onClick={() => move(i, i + 1)} disabled={i === lessons.length - 1} aria-label={`Move lesson ${i + 1} down`}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30"><ChevronDown className="h-4 w-4" /></button>
                    <Menu label={`Actions for lesson ${i + 1}`} trigger={(p) => (
                      <button {...p} aria-label={`Actions for lesson ${i + 1}`} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink">
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    )}>
                      <MenuItem icon={Pencil} onSelect={() => setEditing({ ...l, position: i + 1 })}>Edit</MenuItem>
                      <MenuSeparator />
                      <MenuItem icon={Trash2} danger onSelect={() => remove(l)}>Delete</MenuItem>
                    </Menu>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {editing && (
        <LessonForm
          courseId={courseId}
          initial={editing.id ? editing : null}
          position={editing.position || lessons.length + 1}
          videos={videos}
          req={req}
          toast={toast}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}

      {editingCourse && course && (
        <CourseForm initial={course} categories={categories} req={req} toast={toast}
          onClose={() => setEditingCourse(false)} onSaved={() => { setEditingCourse(false); load(); }} />
      )}
    </Page>
  );
}
