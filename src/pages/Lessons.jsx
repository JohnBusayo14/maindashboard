import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, BookOpen, ImagePlus, X, Zap } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/ui/Sheet.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import { Page } from '../components/ui/PageHeader.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import HymnPicker from '../components/HymnPicker.jsx';
import RichTextarea from '../components/RichTextarea.jsx';
import { SundaySchoolHeader, ClassPicker, useClassChoice, classLabel } from '../components/SundaySchool.jsx';
import { LANGS, TRANS_LANGS, dirOf } from '../constants.js';

const safeArr = (v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    try { const x = JSON.parse(v); return Array.isArray(x) ? x : []; }
    catch { return []; }
  }
  return [];
};

const blankContent = () => ({
  memory_verse:    '',
  background:      '',
  conclusion:      '',
  lesson_part:     [],
  devotional_days: [],
  questions:       [],
});

const DAY_LABELS = [
  'Day 1 — Monday', 'Day 2 — Tuesday', 'Day 3 — Wednesday',
  'Day 4 — Thursday', 'Day 5 — Friday', 'Day 6 — Saturday',
];

export default function Lessons() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [activeCat, setActiveCat] = useClassChoice(params.get('class') || undefined);
  const [units, setUnits]         = useState(null);        // null while loading
  const [unitFilter, setUnitFilter] = useState(params.get('unit') || '');
  const [rows, setRows]           = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [editing, setEditing]     = useState(null);

  // A link from Units or the palette (?class=…&unit=…) picks the class and unit.
  useEffect(() => {
    const c = params.get('class');
    if (c && c !== activeCat) setActiveCat(c);
    if (params.get('class') || params.get('unit')) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Units of the chosen class
  useEffect(() => {
    let cancelled = false;
    setUnits(null);
    (async () => {
      try {
        const us = await req(`/api/units?category=${activeCat}`);
        if (cancelled) return;
        setUnits(Array.isArray(us) ? us : []);
        setUnitFilter((f) => (f && !us.find((u) => u.id === f) ? '' : f));
      } catch (e) {
        if (!cancelled) { setUnits([]); setError(e.message || 'The units could not be loaded.'); }
      }
    })();
    return () => { cancelled = true; };
  }, [activeCat, req]);

  const load = useCallback(async () => {
    if (units == null) return;
    setLoading(true);
    try {
      let lessons;
      if (unitFilter) {
        lessons = await req(`/api/units/${unitFilter}/lessons`);
      } else {
        const chunks = await Promise.all(units.map((u) => req(`/api/units/${u.id}/lessons`).catch(() => [])));
        lessons = chunks.flat();
      }
      setRows(Array.isArray(lessons) ? lessons : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The lessons could not be loaded.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [req, unitFilter, units]);

  useEffect(() => { load(); }, [load]);

  const onDelete = async (l) => {
    const ok = await confirm({
      title: `Delete lesson ${l.lesson_number ?? ''} “${l.title}”?`.replace('  ', ' '),
      message: 'Its quiz questions are deleted with it, in every language.',
      confirmLabel: 'Delete lesson', irreversible: true,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/lessons/${l.id}`, 'DELETE');
      toast.success(`${l.title} deleted.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The lesson could not be deleted.');
    }
  };

  const unitTitle = (id) => units?.find((u) => u.id === id)?.title || id;
  const noUnits = units != null && units.length === 0;
  const newLesson = () => setEditing({ unit_id: unitFilter || '' });

  const columns = [
    { id: 'n', header: '#', align: 'right', hideable: false, sortValue: (l) => l.lesson_number ?? 0, className: 'w-12',
      cell: (l) => <span className="tabular text-zinc-500">{l.lesson_number ?? '—'}</span> },
    { id: 'title', header: 'Lesson', hideable: false, sortValue: (l) => l.title,
      cell: (l) => (
        <div className="min-w-0">
          <div className="font-medium text-ink">{l.title}</div>
          {l.topic && <div className="mt-0.5 line-clamp-1 text-[12px] text-zinc-500">{l.topic}</div>}
        </div>
      ) },
    { id: 'unit', header: 'Unit', hideBelow: 'md', sortValue: (l) => unitTitle(l.unit_id), cell: (l) => unitTitle(l.unit_id) },
    { id: 'date', header: 'Date', hideBelow: 'lg', sortValue: (l) => l.lesson_date || '', cell: (l) => <span className="tabular whitespace-nowrap text-zinc-500">{l.lesson_date || '—'}</span> },
    { id: 'made', header: 'Content', hideBelow: 'lg',
      cell: (l) => {
        const p = safeArr(l.lesson_part).length, d = safeArr(l.devotional_days).length, q = safeArr(l.questions).length;
        return <span className="tabular whitespace-nowrap text-[12px] text-zinc-500">{p} part{p === 1 ? '' : 's'} · {d} day{d === 1 ? '' : 's'} · {q} question{q === 1 ? '' : 's'}</span>;
      } },
  ];

  return (
    <Page>
      <SundaySchoolHeader title="Lessons"
        description="Each lesson’s text, parts, devotional days and questions, in every language."
        actions={<button type="button" onClick={newLesson} className="btn-primary" disabled={!units?.length}
          title={noUnits ? 'Create a unit first' : undefined}><Plus className="h-4 w-4" /> New lesson</button>} />

      <DataTable label={`${classLabel(activeCat)} lessons`} columns={columns} rows={rows} loading={loading || units == null} error={error} onRetry={load}
        searchText={(l) => `${l.lesson_number ?? ''} ${l.title} ${l.topic || ''}`} searchPlaceholder="Search lessons" storageKey="lessons"
        initialSort={{ id: 'n', dir: 'asc' }}
        filters={<>
          <ClassPicker value={activeCat} onChange={setActiveCat} />
          <select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)} aria-label="Unit"
            className="input h-8 w-auto max-w-[220px] py-0 text-[13px]" disabled={!units?.length}>
            <option value="">All units</option>
            {(units || []).map((u) => <option key={u.id} value={u.id}>{u.title}</option>)}
          </select>
        </>}
        onRowClick={setEditing}
        rowActions={(l) => [
          { label: 'Edit', icon: Pencil, onSelect: () => setEditing(l) },
          { label: 'Quiz questions', icon: Zap, to: `/sunday-school/quizzes?class=${activeCat}&lesson=${l.id}` },
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(l) },
        ]}
        empty={noUnits
          ? { icon: BookOpen, title: `No ${classLabel(activeCat).toLowerCase()} units yet`, description: 'Lessons live inside a unit. Create a unit first.',
              action: <Link to="/sunday-school/units" className="btn-primary btn-sm">Go to Units</Link> }
          : { icon: BookOpen, title: 'No lessons yet', description: unitFilter ? 'This unit has no lessons yet.' : 'Add the first lesson for this age group.',
              action: <button type="button" onClick={newLesson} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New lesson</button> }} />

      {editing && (
        <LessonModal
          initial={editing}
          units={units || []}
          activeCat={activeCat}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
          req={req}
          toast={toast}
        />
      )}
    </Page>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Lesson editor modal
// ─────────────────────────────────────────────────────────────────────────────
function LessonModal({ initial, units, activeCat, onClose, onSaved, req, toast }) {
  const isEdit = !!initial.id;

  // Top-level header fields
  const [unitId, setUnitId]                     = useState(initial.unit_id || '');
  const [lessonNumber, setLessonNumber]         = useState(initial.lesson_number || '');
  const [title, setTitle]                       = useState(initial.title || '');
  const [lessonDate, setLessonDate]             = useState(initial.lesson_date || '');
  const [topic, setTopic]                       = useState(initial.topic || '');
  const [quarterTheme, setQuarterTheme]         = useState(initial.quarter_theme || '');
  const [hymns, setHymns]                       = useState(initial.suggested_hymns || '');
  const [devReading, setDevReading]             = useState(initial.devotional_reading || '');
  const [memoryPassage, setMemoryPassage]       = useState(initial.memory_verse_passage || '');
  const [sortOrder, setSortOrder]               = useState(initial.sort_order ?? 0);

  // Per-language content blocks
  const [content, setContent] = useState(() => {
    const c = {
      en: {
        memory_verse:    initial.memory_verse || '',
        background:      initial.lesson_background || '',
        conclusion:      initial.lesson_conclusion || '',
        lesson_part:     safeArr(initial.lesson_part),
        devotional_days: safeArr(initial.devotional_days),
        questions:       safeArr(initial.questions).map(normQuestion),
      },
      ...Object.fromEntries(TRANS_LANGS.map((l) => [l.code, blankContent()])),
    };
    return c;
  });

  const [tab, setTab]               = useState('en');
  const [saving, setSaving]         = useState(false);
  const [loadingTr, setLoadingTr]   = useState(false);

  // On edit, fetch translations and merge them in.
  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    setLoadingTr(true);
    req(`/api/admin/lessons/${initial.id}`)
      .then((full) => {
        if (cancelled) return;
        const tr = full.translations || {};
        setContent((prev) => {
          const next = { ...prev };
          for (const lang of TRANS_LANGS.map((l) => l.code)) {
            if (tr[lang]) {
              next[lang] = {
                memory_verse:    tr[lang].memory_verse      || '',
                background:      tr[lang].lesson_background || '',
                conclusion:      tr[lang].lesson_conclusion || '',
                lesson_part:     safeArr(tr[lang].lesson_part),
                devotional_days: safeArr(tr[lang].devotional_days),
                questions:       safeArr(tr[lang].questions).map(normQuestion),
              };
            }
          }
          return next;
        });
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadingTr(false); });
    return () => { cancelled = true; };
  }, [isEdit, initial.id, req]);

  const setLang = (lang, k, v) =>
    setContent((c) => ({ ...c, [lang]: { ...c[lang], [k]: v } }));

  const submit = async (e) => {
    e.preventDefault();
    if (!unitId)        return toast.error('Choose the unit this lesson belongs to.');
    if (!title.trim())  return toast.error('Give the lesson a title.');

    setSaving(true);
    try {
      const body = {
        unit_id:               unitId,
        lesson_number:         parseInt(lessonNumber, 10) || null,
        title:                 title.trim(),
        lesson_date:           lessonDate.trim() || null,
        topic:                 topic.trim() || null,
        quarter_theme:         quarterTheme.trim() || null,
        suggested_hymns:       hymns.trim() || null,
        devotional_reading:    devReading.trim() || null,
        memory_verse_passage:  memoryPassage.trim() || null,
        sort_order:            parseInt(sortOrder, 10) || 0,
        content:               content,
      };
      if (isEdit) await req(`/api/admin/lessons/${initial.id}`, 'PUT', body);
      else        await req('/api/admin/lessons', 'POST', body);
      toast.success(isEdit ? 'Lesson saved.' : 'Lesson created.');
      onSaved();
    } catch (err) {
      toast.error(err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const isFilled = (lang) => {
    const c = content[lang];
    if (!c) return false;
    if (lang === 'en') return !!title.trim() || !!c.background || c.lesson_part.length > 0;
    return !!c.background || !!c.conclusion || c.lesson_part.length > 0 || c.questions.length > 0;
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? initial.title || 'Lesson' : 'New lesson'}
      sub={isEdit ? `Lesson ${initial.lesson_number ?? ''} · ${classLabel(activeCat)}` : `In the ${classLabel(activeCat).toLowerCase()} class`}
      size="2xl"
      footer={
        <>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={submit} disabled={saving} className="btn-primary">
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create lesson'}
          </button>
        </>
      }
    >
      <form onSubmit={submit}>
        {/* ─── Header fields ──────────────────────────────────────────────── */}
        <div className="rounded-lg border border-zinc-200 bg-surface p-4">
          <h3 className="mb-3 text-[13px] font-medium text-zinc-700">About this lesson</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <label htmlFor="lessons-unit" className="label">Unit</label>
              <select id="lessons-unit"
                className="input"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              >
                <option value="">Choose a unit</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="lessons-lesson-number" className="label">Lesson number</label>
              <input id="lessons-lesson-number"
                type="number"
                className="input tabular"
                value={lessonNumber}
                onChange={(e) => setLessonNumber(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="lessons-order" className="label">Order</label>
              <input id="lessons-order"
                type="number"
                className="input tabular"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="lessons-date" className="label">Date</label>
              <input id="lessons-date"
                className="input"
                value={lessonDate}
                onChange={(e) => setLessonDate(e.target.value)}
                placeholder="2026-01-04"
              />
            </div>

            <div className="sm:col-span-6">
              <label htmlFor="lesson-rt-1" className="label">Title</label>
              <RichTextarea id="lesson-rt-1" single value={title} onChange={setTitle} />
            </div>
            <div className="sm:col-span-6">
              <label htmlFor="lesson-rt-2" className="label">Topic</label>
              <RichTextarea id="lesson-rt-2" single value={topic} onChange={setTopic} />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="lessons-quarter-theme" className="label">Quarter theme</label>
              <input id="lessons-quarter-theme" className="input" value={quarterTheme} onChange={(e) => setQuarterTheme(e.target.value)} placeholder="Optional" />
            </div>
            <div className="sm:col-span-3">
              <label className="label">Suggested hymns</label>
              {/* Multi-select pulled from the Hymns submenu. Stored as the
                  same comma-separated MHB numbers string the backend already
                  expects, so the mobile app's existing parser works
                  unchanged. */}
              <HymnPicker
                value={hymns}
                onChange={setHymns}
                req={req}
                toast={toast}
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="lessons-devotional-reading" className="label">Devotional reading</label>
              <input id="lessons-devotional-reading" className="input" value={devReading} onChange={(e) => setDevReading(e.target.value)} placeholder="Philemon 1:1–25" />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="lessons-memory-verse-passage" className="label">Memory verse passage</label>
              <input id="lessons-memory-verse-passage" className="input" value={memoryPassage} onChange={(e) => setMemoryPassage(e.target.value)} placeholder="Phlm 1:7" />
            </div>
          </div>
        </div>

        {/* ─── Language tabs ──────────────────────────────────────────────── */}
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-0.5 rounded-md border border-zinc-200 bg-surface p-0.5" role="group" aria-label="Language">
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setTab(l.code)}
                  aria-pressed={tab === l.code}
                  className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[13px] font-medium transition-colors ${
                    tab === l.code ? 'bg-raised text-ink shadow-[0_0_0_1px_rgb(var(--line))]' : 'text-zinc-500 hover:text-ink'
                  }`}
                >
                  {l.label}
                  {isFilled(l.code) && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-label="has content" />}
                </button>
              ))}
            </div>
            {loadingTr && <span className="text-xs text-zinc-500">Loading translations…</span>}
          </div>

          {tab !== 'en' && (
            <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
              The {LANGS.find((l) => l.code === tab)?.label} lesson. An empty field shows the English text in the app.
            </div>
          )}

          <div dir={dirOf(tab)}>
          <LangPanel
            lang={tab}
            content={content[tab]}
            onChange={(k, v) => setLang(tab, k, v)}
            mutateArr={(k, fn) => setLang(tab, k, fn(content[tab][k]))}
          />
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Per-language content panel — text fields + 3 nested array editors
// ─────────────────────────────────────────────────────────────────────────────
function LangPanel({ lang, content, onChange, mutateArr }) {
  const set = (k) => (v) => onChange(k, v);
  const upper = lang.toUpperCase();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor={`lesson-rt-3-${lang ?? 'en'}`} className="label">Memory verse</label>
        <RichTextarea id={`lesson-rt-3-${lang ?? 'en'}`}
          className="min-h-[100px]"
          value={content.memory_verse}
          onChange={set('memory_verse')}
        />
      </div>
      <div>
        <label htmlFor={`lesson-rt-4-${lang ?? 'en'}`} className="label">Lesson background</label>
        <RichTextarea id={`lesson-rt-4-${lang ?? 'en'}`}
          className="min-h-[240px]"
          value={content.background}
          onChange={set('background')}
        />
      </div>
      <div>
        <label htmlFor={`lesson-rt-5-${lang ?? 'en'}`} className="label">Conclusion</label>
        <RichTextarea id={`lesson-rt-5-${lang ?? 'en'}`}
          className="min-h-[180px]"
          value={content.conclusion}
          onChange={set('conclusion')}
        />
      </div>

      <PartsEditor
        items={content.lesson_part}
        upper={upper}
        onChange={(fn) => mutateArr('lesson_part', fn)}
      />
      <DaysEditor
        items={content.devotional_days}
        upper={upper}
        onChange={(fn) => mutateArr('devotional_days', fn)}
      />
      <QuestionsEditor
        items={content.questions}
        upper={upper}
        onChange={(fn) => mutateArr('questions', fn)}
      />
    </div>
  );
}

function PartsEditor({ items, upper, onChange }) {
  const add  = () => onChange((arr) => [...arr, { part_topic: '', part_para1: '', part_para2: '', part_image_url: '' }]);
  const rem  = (i) => onChange((arr) => arr.filter((_, idx) => idx !== i));
  const upd  = (i, k, v) => onChange((arr) => arr.map((p, idx) => (idx === i ? { ...p, [k]: v } : p)));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="label !mb-0">Parts ({upper})</label>
        <button type="button" onClick={add} className="btn-soft text-xs">
          <Plus className="h-3.5 w-3.5" /> Add part
        </button>
      </div>
      {items.length === 0 ? (
        <div className="rounded-md bg-zinc-25 px-3 py-2.5 text-[12px] text-zinc-500">
          No parts yet. Lessons usually have 2–3 parts.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((p, i) => (
            <div key={i} className="rounded-lg bg-zinc-25 p-3 ring-1 ring-zinc-100">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-zinc-500">
                  Part {i + 1}
                </span>
                <button type="button" onClick={() => rem(i)} className="rounded p-1 text-zinc-500 hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex flex-col gap-2">
                <PartImageField
                  value={p.part_image_url || ''}
                  onChange={(v) => upd(i, 'part_image_url', v)}
                />
                <RichTextarea
                  single
                  value={p.part_topic || ''}
                  onChange={(v) => upd(i, 'part_topic', v)}
                  placeholder="Part topic"
                />
                <RichTextarea
                  className="min-h-[220px]"
                  value={p.part_para1 || ''}
                  onChange={(v) => upd(i, 'part_para1', v)}
                  placeholder="Paragraph 1"
                />
                <RichTextarea
                  className="min-h-[160px]"
                  value={p.part_para2 || ''}
                  onChange={(v) => upd(i, 'part_para2', v)}
                  placeholder="Paragraph 2 (optional)"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Per-part header image. Accepts either a remote URL or a file uploaded from
// disk (read as a base64 data URL, capped at ~1.5MB to keep the lesson_part
// JSONB row small). The mobile app's <Image source={{ uri }} /> handles both
// `https://...` URLs and `data:image/...;base64,...` strings unchanged.
function PartImageField({ value, onChange }) {
  const onFile = (file) => {
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      alert('Image too large — keep it under 1.5 MB or paste a URL instead.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result || ''));
    reader.readAsDataURL(file);
  };
  const hasImage = !!value;

  return (
    <div className="rounded-md bg-white p-2.5 ring-1 ring-zinc-200">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[12px] font-medium text-zinc-500">
          Header image (optional)
        </span>
        {hasImage && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="flex items-center gap-1 rounded p-1 text-[11px] font-semibold text-zinc-500 hover:bg-red-50 hover:text-red-600"
            title="Remove image"
          >
            <X className="h-3 w-3" /> Remove
          </button>
        )}
      </div>
      {hasImage && (
        <img
          src={value}
          alt=""
          className="mb-2 h-28 w-full rounded-md object-cover ring-1 ring-zinc-200"
        />
      )}
      <input
        className="input mb-1.5"
        value={value.startsWith('data:') ? '' : value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="https://… (or upload below)"
      />
      <label className="flex cursor-pointer items-center gap-2 rounded-md bg-zinc-50 px-2.5 py-1.5 text-[12px] font-semibold text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-100">
        <ImagePlus className="h-3.5 w-3.5" />
        Upload from device
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </label>
    </div>
  );
}

function DaysEditor({ items, upper, onChange }) {
  const add = () =>
    onChange((arr) => [...arr, { day: DAY_LABELS[arr.length] || `Day ${arr.length + 1}`, title: '', scripture: '' }]);
  const rem = (i) => onChange((arr) => arr.filter((_, idx) => idx !== i));
  const upd = (i, k, v) => onChange((arr) => arr.map((d, idx) => (idx === i ? { ...d, [k]: v } : d)));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="label !mb-0">Devotional days ({upper})</label>
        <button type="button" onClick={add} className="btn-soft text-xs">
          <Plus className="h-3.5 w-3.5" /> Add day
        </button>
      </div>
      {items.length === 0 ? (
        <div className="rounded-md bg-zinc-25 px-3 py-2.5 text-[12px] text-zinc-500">
          No days yet. Six days (Mon–Sat) is the typical pattern.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((d, i) => (
            <div key={i} className="rounded-lg bg-zinc-25 p-3 ring-1 ring-zinc-100">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-zinc-500">
                  {DAY_LABELS[i] || `Day ${i + 1}`}
                </span>
                <button type="button" onClick={() => rem(i)} className="rounded p-1 text-zinc-500 hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  className="input"
                  value={d.day || ''}
                  onChange={(e) => upd(i, 'day', e.target.value)}
                  placeholder="Label"
                />
                <RichTextarea
                  single
                  value={d.title || ''}
                  onChange={(v) => upd(i, 'title', v)}
                  placeholder="Day title"
                />
                <input
                  className="input"
                  value={d.scripture || ''}
                  onChange={(e) => upd(i, 'scripture', e.target.value)}
                  placeholder="Scripture (e.g. Phlm 1:1–3)"
                />
              </div>
              <div className="mt-2 flex flex-col gap-2">
                <RichTextarea
                  className="min-h-[120px]"
                  value={d.text || ''}
                  onChange={(v) => upd(i, 'text', v)}
                  placeholder="Devotional message"
                />
                <RichTextarea
                  className="min-h-[50px]"
                  value={d.emphasis || ''}
                  onChange={(v) => upd(i, 'emphasis', v)}
                  placeholder="Point of emphasis"
                />
                <RichTextarea
                  className="min-h-[50px]"
                  value={d.prayer || ''}
                  onChange={(v) => upd(i, 'prayer', v)}
                  placeholder="Prayer point"
                />
                <input
                  className="input"
                  value={d.bible_reading || ''}
                  onChange={(e) => upd(i, 'bible_reading', e.target.value)}
                  placeholder="Bible in a year (e.g. Morning: Mk. 16; Evening: Lev. 13-14)"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Questions are stored as plain strings, or { text, answer } when a suggested
// answer exists (the app reveals it on tap). Keep both shapes round-tripping.
function normQuestion(q) {
  if (typeof q === 'string') return q;
  return q?.answer ? { text: q?.text || '', answer: q.answer } : q?.text || '';
}

function QuestionsEditor({ items, upper, onChange }) {
  const add = () => onChange((arr) => [...arr, '']);
  const rem = (i) => onChange((arr) => arr.filter((_, idx) => idx !== i));
  const qText = (q) => (typeof q === 'string' ? q : q?.text || '');
  const qAnswer = (q) => (typeof q === 'string' ? '' : q?.answer || '');
  const upd = (i, field, v) => onChange((arr) => arr.map((q, idx) => {
    if (idx !== i) return q;
    const next = { text: qText(q), answer: qAnswer(q), [field]: v };
    return next.answer ? next : next.text;
  }));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="label !mb-0">Discussion questions ({upper})</label>
        <button type="button" onClick={add} className="btn-soft text-xs">
          <Plus className="h-3.5 w-3.5" /> Add question
        </button>
      </div>
      {items.length === 0 ? (
        <div className="rounded-md bg-zinc-25 px-3 py-2.5 text-[12px] text-zinc-500">
          No questions yet.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((q, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="mt-2.5 w-6 shrink-0 text-right text-xs font-semibold text-zinc-400 tabular">
                {i + 1}
              </span>
              <div className="flex flex-1 flex-col gap-1.5">
                <RichTextarea
                  className="min-h-[90px]"
                  value={qText(q)}
                  onChange={(v) => upd(i, 'text', v)}
                  placeholder="Discussion question…"
                />
                <RichTextarea
                  className="min-h-[80px] text-[13px]"
                  value={qAnswer(q)}
                  onChange={(v) => upd(i, 'answer', v)}
                  placeholder="Suggested answer (optional, shown on tap in the app)…"
                />
              </div>
              <button
                type="button"
                onClick={() => rem(i)}
                className="mt-1 rounded p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
