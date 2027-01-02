import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, Zap } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/ui/Sheet.jsx';
import { Page } from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { SkeletonLines } from '../components/ui/Skeleton.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { SundaySchoolHeader, ClassPicker, useClassChoice, classLabel } from '../components/SundaySchool.jsx';
import { CATEGORIES, LANGS } from '../constants.js';

const ANSWER_KEYS = ['a', 'b', 'c', 'd'];

export default function Quizzes() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [activeCat, setActiveCat] = useClassChoice(params.get('class') || undefined);
  const [lessons, setLessons]     = useState(null);
  const [lessonId, setLessonId]   = useState(params.get('lesson') || '');
  const [rows, setRows]           = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [editing, setEditing]     = useState(null);

  // A link from Lessons (?class=…&lesson=…) opens that lesson's questions.
  useEffect(() => {
    const c = params.get('class');
    if (c && c !== activeCat) setActiveCat(c);
    if (c || params.get('lesson')) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The lessons of the chosen class, for the lesson picker.
  useEffect(() => {
    let cancelled = false;
    setLessons(null);
    (async () => {
      try {
        const us = await req(`/api/units?category=${activeCat}`);
        const chunks = await Promise.all((us || []).map((u) => req(`/api/units/${u.id}/lessons`).catch(() => [])));
        if (cancelled) return;
        const flat = chunks.flat().sort((x, y) => (x.lesson_number || 0) - (y.lesson_number || 0));
        setLessons(flat);
        setLessonId((id) => (id && flat.find((l) => String(l.id) === String(id)) ? id : String(flat[0]?.id || '')));
      } catch (e) {
        if (!cancelled) { setLessons([]); setError(e.message || 'The lessons could not be loaded.'); }
      }
    })();
    return () => { cancelled = true; };
  }, [activeCat, req]);

  const loadQuestions = useCallback(async () => {
    if (!lessonId) { setRows([]); return; }
    setLoading(true);
    try {
      const data = await req(`/api/quiz/${lessonId}`);
      setRows(Array.isArray(data) ? data : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The questions could not be loaded.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [req, lessonId]);

  useEffect(() => { loadQuestions(); }, [loadQuestions]);

  const onDelete = async (q) => {
    const ok = await confirm({ title: 'Delete this question?', message: q.question, confirmLabel: 'Delete question' });
    if (!ok) return;
    try {
      await req(`/api/admin/quiz/${q.id}`, 'DELETE');
      toast.success('Question deleted.');
      loadQuestions();
    } catch (e) {
      toast.error(e.message || 'The question could not be deleted.');
    }
  };

  const lesson = lessons?.find((l) => String(l.id) === String(lessonId));
  const newQuestion = () => setEditing({ lesson_id: lessonId ? parseInt(lessonId, 10) : null, category_id: 'all' });

  return (
    <Page>
      <SundaySchoolHeader title="Quizzes"
        description="Multiple-choice questions at the end of a lesson. A right answer earns its points."
        actions={<button type="button" onClick={newQuestion} className="btn-primary" disabled={!lessonId}
          title={!lessonId ? 'Choose a lesson first' : undefined}><Plus className="h-4 w-4" /> New question</button>} />

      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-raised">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2.5">
          <ClassPicker value={activeCat} onChange={setActiveCat} />
          <select value={lessonId} onChange={(e) => setLessonId(e.target.value)} aria-label="Lesson"
            className="input h-8 w-auto min-w-0 max-w-full flex-1 py-0 text-[13px] sm:max-w-sm" disabled={!lessons?.length}>
            {!lessons?.length && <option value="">No lessons in this class</option>}
            {(lessons || []).map((l) => <option key={l.id} value={l.id}>Lesson {l.lesson_number ?? '?'}: {l.title}</option>)}
          </select>
          {lesson && <span className="ml-auto text-[13px] tabular text-zinc-500">{rows.length} question{rows.length === 1 ? '' : 's'}</span>}
        </div>

        {error ? (
          <EmptyState tone="error" title="Couldn’t load the questions" description={error} compact
            action={<button type="button" className="btn-ghost btn-sm" onClick={loadQuestions}>Try again</button>} />
        ) : lessons == null || loading ? (
          <div className="space-y-5 p-5"><SkeletonLines lines={3} /><SkeletonLines lines={3} /></div>
        ) : !lessons.length ? (
          <EmptyState icon={Zap} title="No lessons in this class yet" description="Quiz questions belong to a lesson. Add a lesson first."
            action={<Link to="/sunday-school/lessons" className="btn-primary btn-sm">Go to Lessons</Link>} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Zap} title="No questions for this lesson yet" description="Add the questions people answer after reading it."
            action={<button type="button" onClick={newQuestion} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New question</button>} />
        ) : (
          <ol className="divide-y divide-zinc-200">
            {rows.map((q, i) => (
              <li key={q.id} className="px-4 py-4 sm:px-5">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12px] text-zinc-500">
                      Question {i + 1} · {q.points || 10} points
                      {q.category_id && q.category_id !== 'all' && <> · {classLabel(q.category_id)} only</>}
                      {q.lang && q.lang !== 'en' && <> · {LANGS.find((l) => l.code === q.lang)?.label || q.lang}</>}
                    </div>
                    <div className="mt-0.5 text-[15px] font-medium text-ink">{q.question}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => setEditing(q)} className="btn-icon" aria-label={`Edit question ${i + 1}`}><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => onDelete(q)} className="btn-icon hover:text-red-600" aria-label={`Delete question ${i + 1}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ANSWER_KEYS.map((k) => {
                    const text = q.options?.[k] || q.options?.[k.toUpperCase()] || '';
                    if (!text) return null;
                    const correct = (q.correct_answer || '').toLowerCase() === k;
                    return (
                      <li key={k} className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[13px] ${
                        correct ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-zinc-200 text-zinc-700'}`}>
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold ${
                          correct ? 'bg-emerald-600 text-[#fff]' : 'bg-zinc-100 text-zinc-600'}`}>{k.toUpperCase()}</span>
                        <span className="min-w-0 flex-1 truncate">{text}</span>
                        {correct && <span className="shrink-0 text-[12px] font-medium">Right answer</span>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>

      {editing && (
        <QuestionModal
          initial={editing}
          lessons={lessons || []}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); loadQuestions(); }}
          req={req}
          toast={toast}
        />
      )}
    </Page>
  );
}

function QuestionModal({ initial, lessons, onClose, onSaved, req, toast }) {
  const isEdit = !!initial.id;
  const [lessonId, setLessonId]     = useState(initial.lesson_id ? String(initial.lesson_id) : '');
  const [question, setQuestion]     = useState(initial.question || '');
  const [opts, setOpts]             = useState(() => {
    const o = initial.options || {};
    return {
      a: o.a || o.A || '',
      b: o.b || o.B || '',
      c: o.c || o.C || '',
      d: o.d || o.D || '',
    };
  });
  const [answer, setAnswer]         = useState((initial.correct_answer || 'a').toLowerCase());
  const [points, setPoints]         = useState(initial.points || 10);
  const [category, setCategory]     = useState(initial.category_id || 'all');
  const [lang, setLang]             = useState(initial.lang || 'en');
  const [saving, setSaving]         = useState(false);

  const setOpt = (k, v) => setOpts((o) => ({ ...o, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!lessonId)             return toast.error('Choose the lesson this question belongs to.');
    if (!question.trim())      return toast.error('Write the question.');
    if (!opts[answer]?.trim()) return toast.error(`Option ${answer.toUpperCase()} is marked as the right answer, but it is empty.`);

    setSaving(true);
    try {
      const body = {
        lesson_id:      parseInt(lessonId, 10),
        question:       question.trim(),
        options: {
          a: opts.a.trim(),
          b: opts.b.trim(),
          c: opts.c.trim(),
          d: opts.d.trim(),
        },
        correct_answer: answer,
        points:         parseInt(points, 10) || 10,
        category_id:    category,
        lang,
      };
      if (isEdit) await req(`/api/admin/quiz/${initial.id}`, 'PUT', body);
      else        await req('/api/admin/quiz', 'POST', body);
      toast.success(isEdit ? 'Question saved.' : 'Question added.');
      onSaved();
    } catch (err) {
      toast.error(err.message || 'The question could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Edit question' : 'New question'}
      sub="Mark the right answer with the circle beside it."
      size="lg"
      footer={
        <>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={submit} disabled={saving} className="btn-primary">
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add question'}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="quizzes-lesson" className="label">Lesson</label>
          <select id="quizzes-lesson"
            className="input"
            value={lessonId}
            onChange={(e) => setLessonId(e.target.value)}
          >
            <option value="">Choose a lesson</option>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                Lesson {l.lesson_number ?? '?'}: {l.title}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="quizzes-question" className="label">Question</label>
          <textarea id="quizzes-question"
            className="input min-h-[80px]"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What did Paul ask Philemon to do?"
          />
        </div>

        {/* Options + correct answer radio */}
        <div className="sm:col-span-2">
          <span className="label">Answers</span>
          <div className="flex flex-col gap-2">
            {ANSWER_KEYS.map((k) => (
              <label
                key={k}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 ring-1 transition ${
                  answer === k
                    ? 'bg-emerald-50 ring-emerald-300'
                    : 'bg-raised ring-zinc-200 hover:bg-zinc-50'
                }`}
              >
                <input
                  type="radio"
                  name="answer"
                  checked={answer === k}
                  onChange={() => setAnswer(k)}
                  aria-label={`Answer ${k.toUpperCase()} is right`}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold ${
                  answer === k ? 'bg-emerald-600 text-white' : 'bg-zinc-200 text-zinc-700'
                }`}>
                  {k.toUpperCase()}
                </span>
                <input
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-400"
                  value={opts[k]}
                  onChange={(e) => setOpt(k, e.target.value)}
                  placeholder={`Answer ${k.toUpperCase()}`}
                  aria-label={`Answer ${k.toUpperCase()}`}
                />
              </label>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="quizzes-points" className="label">Points</label>
          <input id="quizzes-points"
            type="number"
            min="1"
            className="input tabular"
            value={points}
            onChange={(e) => setPoints(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="quizzes-language" className="label">Language</label>
          <select id="quizzes-language" className="input" value={lang} onChange={(e) => setLang(e.target.value)}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="quizzes-show-this-question-to" className="label">Show this question to</label>
          <select id="quizzes-show-this-question-to" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">Every age group</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label} only</option>
            ))}
          </select>
        </div>
      </form>
    </Modal>
  );
}
