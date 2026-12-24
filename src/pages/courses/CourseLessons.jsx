// pages/courses/CourseLessons.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Church Courses › Lessons. /courses/lessons picks a course; /courses/lessons/:id
// lists its lessons: write, edit, reorder (drag a row, or the arrows), delete.
// A lesson is a title, a length, the text (same formatting toolbar as the
// other books: bold, italic, underline, bullets), an optional video (from the
// Video Library, or an outside https link such as YouTube) and an optional PDF
// link, with Yoruba / Igbo / Hausa versions of the title and text.
// API: /api/admin/courses/:id/lessons, /api/admin/courses/videos.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Plus, Pencil, Trash2, GripVertical, ChevronUp, ChevronDown, FileText, Eye, EyeOff,
  Clapperboard, Link2, FileDown, GraduationCap, ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import RichTextarea from '../../components/RichTextarea.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { minutes } from './Courses.jsx';

const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
const clock = (sec) => (sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '');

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

  async function save() {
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
    } catch (e) {
      setErrors(e.fields || {});
      toast.error(e.message || 'Could not save the lesson.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p className="mt-1 text-xs font-medium text-red-600">{errors[k]}</p> : null);
  const empty = !form.body.trim() && form.source === 'none' && !form.pdf_url.trim();

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={isNew ? `New lesson (${position})` : `Lesson ${position}`}
      sub={`${words(form.body).toLocaleString()} words`}
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.title.trim() || empty}
            title={empty ? 'Write some text, or add a video or PDF' : undefined}>
            {saving ? 'Saving…' : isNew ? 'Add lesson' : 'Save'}
          </button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_200px]">
          <div>
            <label className="label">Lesson title</label>
            <input className="input" value={form.title} onChange={set('title')} placeholder="e.g. Assurance of salvation" />
            <Err k="title" />
          </div>
          <div>
            <label className="label">Length in minutes</label>
            <input className="input" inputMode="numeric" value={form.duration_minutes} onChange={set('duration_minutes')} placeholder="15" />
            <Err k="duration_minutes" />
          </div>
        </div>

        <div>
          <label className="label">Text</label>
          <RichTextarea value={form.body} onChange={set('body')} className="min-h-[260px]" placeholder="Write or paste the lesson. Leave a blank line between paragraphs." />
        </div>

        <div className="rounded-xl bg-zinc-25 p-3 ring-1 ring-zinc-200">
          <label className="label">Video (optional)</label>
          <div className="flex rounded-lg bg-white p-0.5 text-sm ring-1 ring-zinc-200">
            {[['none', 'No video'], ['library', 'From the Video Library'], ['link', 'A link']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => set('source')(v)}
                className={`flex-1 rounded-md px-3 py-1.5 font-semibold ${form.source === v ? 'bg-brand-600 text-white' : 'text-zinc-600'}`}>{l}</button>
            ))}
          </div>
          {form.source === 'library' && (
            <div className="mt-3 space-y-2">
              {picked && (
                <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-brand-200">
                  <Clapperboard className="h-4 w-4 text-brand-600" />
                  <span className="flex-1 truncate font-semibold text-ink">{picked.title}</span>
                  {!picked.published && <Badge variant="amber">Not published</Badge>}
                  <span className="text-xs text-zinc-500">{clock(picked.duration_seconds)}</span>
                </div>
              )}
              <input className="input" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search the Video Library" />
              <div className="max-h-48 overflow-y-auto rounded-lg bg-white ring-1 ring-zinc-200">
                {found.length === 0 ? <div className="p-3 text-sm text-zinc-500">No videos match.</div> : found.map((v) => (
                  <button key={v.id} type="button" onClick={() => set('video_id')(v.id)}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-25 ${form.video_id === v.id ? 'bg-brand-50' : ''}`}>
                    <span className="flex-1 truncate">{v.title}</span>
                    <span className="text-xs text-zinc-500">{v.category}</span>
                    {!v.published && <Badge variant="amber">Draft</Badge>}
                  </button>
                ))}
              </div>
              <p className="text-xs text-zinc-500">Members watch it in the app’s player. A video that isn’t published yet stays hidden until it is.</p>
              <Err k="video_id" />
            </div>
          )}
          {form.source === 'link' && (
            <div className="mt-3">
              <input className="input" value={form.video_url} onChange={set('video_url')} placeholder="https://youtu.be/…" />
              <p className="mt-1 text-xs text-zinc-500">Opens in the browser or the YouTube app.</p>
              <Err k="video_url" />
            </div>
          )}
        </div>

        <div>
          <label className="label">PDF link (optional)</label>
          <input className="input" value={form.pdf_url} onChange={set('pdf_url')} placeholder="https://…/handout.pdf" />
          <p className="mt-1 text-xs text-zinc-500">A handout or workbook members can open from the lesson.</p>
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
      </div>
    </Modal>
  );
}

/** /courses/lessons without a course: pick one. */
function PickCourse({ req, toast }) {
  const navigate = useNavigate();
  const [courses, setCourses] = useState(null);
  useEffect(() => {
    req('/api/admin/courses').then((c) => setCourses(Array.isArray(c) ? c : []))
      .catch((e) => { toast.error(e.message || 'Could not load the courses.'); setCourses([]); });
  }, [req, toast]);
  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Church Courses</div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Lessons</h1>
        <p className="mt-1 text-sm text-zinc-500">Choose a course to write or reorder its lessons.</p>
      </div>
      <div className="card overflow-hidden">
        {courses == null ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : courses.length === 0 ? (
          <div className="py-16 text-center">
            <GraduationCap className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">No courses yet</div>
            <Link to="/courses" className="mt-2 inline-block text-sm font-semibold text-brand-600">Create one in Courses</Link>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {courses.map((c) => (
              <li key={c.id}>
                <button onClick={() => navigate(`/courses/lessons/${c.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-25">
                  <span className="flex h-9 w-12 shrink-0 items-center justify-center rounded-md text-lg"
                    style={{ background: c.thumbnail_url ? `center/cover url(${c.thumbnail_url})` : (c.accent_color || '#2F5FE3') }}>
                    {!c.thumbnail_url && (c.cover_emoji || '🎓')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{c.title}</span>
                    <span className="block truncate text-xs text-zinc-500">{c.category_name || 'No category'} · {c.lessons} lesson{c.lessons === 1 ? '' : 's'}</span>
                  </span>
                  {c.status === 'published' ? <Badge variant="blue">Published</Badge> : <Badge variant="amber">Draft</Badge>}
                  <ChevronRight className="h-4 w-4 text-zinc-400" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function CourseLessons() {
  const { courseId } = useParams();
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // {} = new
  const [deleting, setDeleting] = useState(null);
  const [dragFrom, setDragFrom] = useState(null);
  const [dragOver, setDragOver] = useState(null);

  const load = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const [c, l, v] = await Promise.all([
        req(`/api/admin/courses/${courseId}`),
        req(`/api/admin/courses/${courseId}/lessons`),
        req('/api/admin/courses/videos').catch(() => []),
      ]);
      setCourse(c);
      setLessons(Array.isArray(l) ? l : []);
      setVideos(Array.isArray(v) ? v : []);
    } catch (e) {
      toast.error(e.message || 'Could not load the course.');
    } finally {
      setLoading(false);
    }
  }, [req, toast, courseId]);
  useEffect(() => { load(); }, [load]);

  if (!courseId) return <PickCourse req={req} toast={toast} />;

  async function saveOrder(next) {
    const before = lessons;
    setLessons(next);
    try {
      await req(`/api/admin/courses/${courseId}/lessons/order`, 'PUT', { ids: next.map((l) => l.id) });
    } catch (e) {
      setLessons(before);
      toast.error(e.message || 'Could not save the order.');
    }
  }
  const move = (from, to) => {
    if (to < 0 || to >= lessons.length || from === to) return;
    const next = lessons.slice();
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    saveOrder(next);
  };

  async function remove() {
    try {
      await req(`/api/admin/courses/${courseId}/lessons/${deleting.id}`, 'DELETE');
      toast.success(lessons.length === 1 && course?.status === 'published'
        ? 'Lesson deleted. The course has no lessons left, so it is a draft again.' : 'Lesson deleted.');
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function togglePublish() {
    const next = course.status === 'published' ? 'draft' : 'published';
    try {
      await req(`/api/admin/courses/${courseId}`, 'PUT', { status: next });
      toast.success(next === 'published' ? 'The course is live in the app.' : 'The course is hidden.');
      load();
    } catch (e) { toast.error(e.message); }
  }

  const total = lessons.reduce((n, l) => n + (Number(l.duration_minutes) || 0), 0);

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <Link to="/courses" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All courses
      </Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg text-2xl"
            style={{ background: course?.thumbnail_url ? `center/cover url(${course.thumbnail_url})` : (course?.accent_color || '#2F5FE3') }}>
            {!course?.thumbnail_url && (course?.cover_emoji || '🎓')}
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{course?.category_name || 'Church Courses'}</div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{course?.title || (loading ? 'Loading…' : 'Course')}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-500">
              {course && (course.status === 'published' ? <Badge variant="blue">Published</Badge> : <Badge variant="amber">Draft</Badge>)}
              <span>{lessons.length} lesson{lessons.length === 1 ? '' : 's'} · {minutes(course?.duration_minutes || total)}</span>
              {course?.learners ? <span>· {course.learners} learner{course.learners === 1 ? '' : 's'}</span> : null}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {course && (
            <button className="btn-ghost" onClick={togglePublish} disabled={course.status !== 'published' && !lessons.length}>
              {course.status === 'published' ? <><EyeOff className="h-4 w-4" /> Unpublish</> : <><Eye className="h-4 w-4" /> Publish</>}
            </button>
          )}
          <button className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add lesson</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading && !lessons.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : lessons.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">No lessons yet</div>
            <div className="mt-1 text-xs text-zinc-500">Add the first lesson, then publish the course.</div>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {lessons.map((l, i) => (
              <li
                key={l.id}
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
                  <div className="truncate font-semibold text-ink">{l.title}</div>
                  <div className="truncate text-xs text-zinc-500">
                    {[l.duration_minutes ? `${l.duration_minutes} min` : null, `${words(l.body).toLocaleString()} words`,
                      l.completions ? `${l.completions} completed` : null,
                      Object.keys(l.translations || {}).length ? `translated: ${Object.keys(l.translations).join(', ')}` : null].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {l.video_id && <span title={l.video_title || 'Video Library'}><Badge variant={l.video_published ? 'blue' : 'amber'}><Clapperboard className="mr-1 inline h-3 w-3" />{l.video_published ? 'Video' : 'Video not published'}</Badge></span>}
                  {l.video_url && <span title={l.video_url}><Badge variant="zinc"><Link2 className="mr-1 inline h-3 w-3" />Link</Badge></span>}
                  {l.pdf_url && <span title={l.pdf_url}><Badge variant="zinc"><FileDown className="mr-1 inline h-3 w-3" />PDF</Badge></span>}
                </div>
                <div className="flex items-center gap-0.5">
                  <button onClick={() => move(i, i - 1)} disabled={i === 0} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" title="Move up"><ChevronUp className="h-4 w-4" /></button>
                  <button onClick={() => move(i, i + 1)} disabled={i === lessons.length - 1} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" title="Move down"><ChevronDown className="h-4 w-4" /></button>
                  <button onClick={() => setEditing({ ...l, position: i + 1 })} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setDeleting(l)} className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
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

      <Modal
        open={!!deleting}
        size="sm"
        onClose={() => setDeleting(null)}
        title="Delete this lesson?"
        sub={deleting ? `“${deleting.title}” and members’ progress on it will be removed. This can’t be undone.` : ''}
        footer={(
          <>
            <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>Delete</button>
          </>
        )}
      >
        <p className="text-sm text-zinc-600">The other lessons keep their order.</p>
      </Modal>
    </div>
  );
}
