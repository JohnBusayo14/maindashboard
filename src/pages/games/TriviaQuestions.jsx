// pages/games/TriviaQuestions.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Bible Games › Questions: every Bible Trivia question, filtered by level,
// status, category, import batch or words. Each has the right answer, three
// wrong ones (the app shuffles all four), a Bible reference, and optional
// versions in other languages. Import (CSV or JSON) checks the whole file
// first: Preview shows new questions, ones already in the game (skipped) and
// any problem; imported questions are drafts until their batch is published.
// The server pages and filters, so this table is drawn here rather than by
// DataTable (which pages in the browser); it follows the same look.
// API: /api/admin/trivia/questions, /import, /publish (backend routes/trivia.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  HelpCircle, Plus, Search, Pencil, Trash2, Upload, FileUp, Send, Undo2, ChevronLeft, ChevronRight, X, MoreHorizontal,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { Page } from '../../components/ui/PageHeader.jsx';
import SectionHeader from '../../components/ui/SectionHeader.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import Menu, { MenuItem, MenuSeparator } from '../../components/ui/Menu.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { SkeletonRows } from '../../components/ui/Skeleton.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { LANGS, TRANS_LANGS } from '../../constants.js';

const PAGE = 50;
const CSV_HEADER = 'level,difficulty,category,question,correct,wrong1,wrong2,wrong3,bible_reference,yo,ig,ha';
const langName = (c) => LANGS.find((l) => l.code === c)?.label || c.toUpperCase();

const formOf = (q, level) => (q ? {
  level: q.level, difficulty: q.difficulty, category: q.category || '', question: q.question, correct: q.correct,
  wrong: [...(q.wrong || []), '', '', ''].slice(0, 3), bible_reference: q.bible_reference, status: q.status,
  translations: q.translations || {},
} : {
  level: level || 1, difficulty: '', category: '', question: '', correct: '', wrong: ['', '', ''], bible_reference: '', status: 'draft', translations: {},
});

function QuestionForm({ initial, levels, categories, defaultLevel, req, toast, onClose, onSaved }) {
  const isNew = !initial;
  const [form, setForm] = useState(() => formOf(initial, defaultLevel));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const setWrong = (i) => (e) => setForm((f) => ({ ...f, wrong: f.wrong.map((w, j) => (j === i ? e.target.value : w)) }));

  async function save(e) {
    e?.preventDefault();
    if (!form.question.trim()) return;
    setSaving(true);
    setErrors({});
    const body = {
      level: Number(form.level), difficulty: form.difficulty === '' ? null : Number(form.difficulty), category: form.category,
      question: form.question, correct: form.correct, wrong: form.wrong, bible_reference: form.bible_reference,
      status: form.status, translations: compactTranslations(form.translations),
    };
    try {
      if (isNew) await req('/api/admin/trivia/questions', 'POST', body);
      else await req(`/api/admin/trivia/questions/${initial.id}`, 'PUT', body);
      toast.success(isNew ? 'Question added.' : 'Question saved.');
      onSaved();
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message || 'The question could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p id={`tq-err-${k}`} className="mt-1 text-[12px] font-medium text-red-600">{errors[k]}</p> : null);
  const inv = (k) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `tq-err-${k}` } : {});

  return (
    <Sheet
      open
      size="xl"
      onClose={onClose}
      title={isNew ? 'New question' : `Question ${initial.id}`}
      sub="Write the right answer and three wrong ones. The app shuffles their order every time."
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="trivia-question-form" className="btn-primary" disabled={saving || !form.question.trim()}>
            {saving ? 'Saving…' : isNew ? 'Add question' : 'Save question'}
          </button>
        </>
      )}
    >
      <form id="trivia-question-form" onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="tq-level" className="label">Level</label>
            <select id="tq-level" className="input" value={form.level} onChange={set('level')} {...inv('level')}>
              {levels.map((l) => <option key={l.level} value={l.level}>{l.level}: {l.name}</option>)}
            </select>
            <Err k="level" />
          </div>
          <div>
            <label htmlFor="tq-difficulty" className="label">Difficulty, 1 to 10</label>
            <input id="tq-difficulty" className="input tabular" type="number" min={1} max={10} value={form.difficulty} onChange={set('difficulty')}
              placeholder="The level’s" {...inv('difficulty')} />
            <Err k="difficulty" />
          </div>
          <div>
            <label htmlFor="tq-category" className="label">Category</label>
            <input id="tq-category" className="input" list="trivia-categories" value={form.category} onChange={set('category')} placeholder="Prophets" />
            <datalist id="trivia-categories">{categories.map((c) => <option key={c.name} value={c.name} />)}</datalist>
          </div>
          <div>
            <label htmlFor="tq-status" className="label">Status</label>
            <select id="tq-status" className="input" value={form.status} onChange={set('status')}>
              <option value="draft">Draft, hidden</option>
              <option value="live">Live in the game</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="tq-question" className="label">Question</label>
            <textarea id="tq-question" className="input min-h-[70px]" value={form.question} onChange={set('question')} placeholder="Who built the ark?" {...inv('question')} />
            <Err k="question" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tq-correct" className="label">Right answer</label>
            <input id="tq-correct" className="input border-emerald-300" value={form.correct} onChange={set('correct')} {...inv('correct')} />
            <Err k="correct" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tq-ref" className="label">Bible reference</label>
            <input id="tq-ref" className="input" value={form.bible_reference} onChange={set('bible_reference')} placeholder="Genesis 6:14" {...inv('bible_reference')} />
            <Err k="bible_reference" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className={i === 2 ? 'sm:col-span-2' : 'sm:col-span-1'}>
              <label htmlFor={`tq-wrong-${i}`} className="label">Wrong answer {i + 1}</label>
              <input id={`tq-wrong-${i}`} className="input" value={form.wrong[i]} onChange={setWrong(i)} {...inv('wrong')} />
            </div>
          ))}
          <div className="-mt-2 sm:col-span-4"><Err k="wrong" /></div>
        </div>
        <TranslationFields
          fields={[
            { key: 'question', label: 'Question', type: 'text' },
            { key: 'correct', label: 'Right answer', type: 'text' },
            { key: 'wrong', label: 'Three wrong answers', type: 'array', placeholder: 'One per line, in the same order' },
          ]}
          value={form.translations}
          onChange={(v) => setForm((f) => ({ ...f, translations: v }))}
          english={form}
        />
        {TRANS_LANGS.map((l) => <Err key={l.code} k={l.code} />)}
      </form>
    </Sheet>
  );
}

const ACTION = { create: ['success', 'New'], duplicate: ['neutral', 'Already in the game'], error: ['danger', 'Problem'] };

function ImportModal({ req, toast, onClose, onDone }) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [batch, setBatch] = useState('');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const body = () => {
    const t = text.trim();
    if (t.startsWith('[') || t.startsWith('{')) {
      const data = JSON.parse(t);
      return { rows: Array.isArray(data) ? data : data.rows };
    }
    return { csv: text };
  };

  async function run(dryRun) {
    setBusy(true);
    try {
      const res = await req('/api/admin/trivia/import', 'POST', { ...body(), batch: batch.trim() || undefined, dry_run: dryRun });
      if (dryRun) { setPreview(res); if (!batch.trim()) setBatch(res.batch); } else {
        toast.success(`Imported ${res.imported} draft question${res.imported === 1 ? '' : 's'} into “${res.batch}”. ${res.duplicate ? `${res.duplicate} already in the game were skipped.` : ''}`);
        onDone(res.batch);
      }
    } catch (e) {
      toast.error(e instanceof SyntaxError ? 'That JSON can’t be read. Check the file and try again.' : (e.message || 'The import failed.'));
    } finally {
      setBusy(false);
    }
  }

  async function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    setText(await f.text());
    setPreview(null);
    if (!batch) setBatch(f.name.replace(/\.(csv|json)$/i, '').slice(0, 60));
    e.target.value = '';
  }

  const ready = preview && !preview.errors && preview.create > 0;
  const problems = preview?.rows.filter((r) => r.action === 'error') || [];
  const shown = preview ? [...problems, ...preview.rows.filter((r) => r.action !== 'error')].slice(0, 300) : [];
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title="Import questions"
      sub="Every question needs a level, a right answer, three different wrong ones and a Bible reference. Imported questions are drafts until you publish their batch."
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-ghost" onClick={() => run(true)} disabled={busy || !text.trim()}>{busy && !ready ? 'Checking…' : 'Preview'}</button>
          <button type="button" className="btn-primary" onClick={() => run(false)} disabled={busy || !ready}>
            {ready ? `Import ${preview.create} as drafts` : 'Import'}
          </button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={pick} aria-label="Choose a CSV or JSON file" />
          <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}><FileUp className="h-4 w-4" /> Choose file</button>
          <span className="text-sm text-zinc-500">{fileName || 'or paste below'}</span>
          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="tq-batch" className="text-sm text-zinc-600">Batch</label>
            <input id="tq-batch" className="input w-56" value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="levels-6-10" />
          </div>
        </div>
        <label htmlFor="tq-import-text" className="sr-only">Questions as CSV or JSON</label>
        <textarea id="tq-import-text" className="input min-h-[110px] font-mono text-[12px]" value={text}
          onChange={(e) => { setText(e.target.value); setPreview(null); }}
          placeholder={`${CSV_HEADER}\n6,6,Prophets,Which prophet saw a valley of dry bones?,Ezekiel,Daniel,Isaiah,Hosea,Ezekiel 37:1,"… | … | … | … | …",,`} />
        <p className="text-[12px] text-zinc-500">
          CSV columns: <span className="font-mono">{CSV_HEADER}</span>. A language column holds the five texts in order, separated by “ | ”: question | right | wrong | wrong | wrong.
        </p>
        {preview && (
          <div>
            <div className="mb-2 flex flex-wrap gap-2 text-sm">
              <StatusBadge tone="success">{preview.create} new</StatusBadge>
              <StatusBadge tone="neutral">{preview.duplicate} already in the game</StatusBadge>
              {preview.errors ? <StatusBadge tone="danger">{preview.errors} with problems</StatusBadge> : null}
              {Object.entries(preview.by_level || {}).map(([l, n]) => <StatusBadge key={l} tone="info" dot={false}>Level {l}: {n}</StatusBadge>)}
            </div>
            {preview.errors ? <p role="alert" className="mb-2 text-sm font-medium text-red-600">Fix the rows marked Problem and preview again. Nothing has been imported.</p> : null}
            <div className="max-h-[320px] overflow-auto rounded-md border border-zinc-200">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-zinc-200 text-left text-[12px] font-medium text-zinc-500">
                    <th scope="col" className="px-3 py-2">Row</th><th scope="col" className="px-3 py-2">Level</th>
                    <th scope="col" className="px-3 py-2">Question</th><th scope="col" className="px-3 py-2"><span className="sr-only">Result</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {shown.map((r) => (
                    <tr key={r.line} className={r.errors ? 'bg-red-50' : ''}>
                      <td className="px-3 py-1.5 tabular text-zinc-500">{r.line}</td>
                      <td className="px-3 py-1.5 tabular text-zinc-500">{r.level ?? '—'}</td>
                      <td className="px-3 py-1.5">
                        <div className="text-ink">{r.question || <span className="text-zinc-400">No question</span>}</div>
                        <div className="text-[12px] text-zinc-500">{r.bible_reference}{r.languages?.length ? `. In ${r.languages.map(langName).join(', ')}` : ''}</div>
                        {r.errors && <div className="text-[12px] text-red-600">{Object.values(r.errors).join(' ')}</div>}
                      </td>
                      <td className="px-3 py-1.5 text-right"><StatusBadge tone={ACTION[r.action][0]}>{ACTION[r.action][1]}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.rows.length > shown.length && <p className="mt-1 text-[12px] text-zinc-500">Showing {shown.length} of {preview.rows.length} rows, problems first.</p>}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function TriviaQuestions() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const level = params.get('level') || '';
  const status = params.get('status') || '';
  const category = params.get('category') || '';
  const batch = params.get('batch') || '';
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState({ total: 0, rows: [], categories: [], batches: [] });
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null); // 'new' or a question
  const [importing, setImporting] = useState(false);

  const setFilter = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
    setOffset(0);
    setSelected(new Set());
  };

  // Search a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => { setTerm(q.trim()); setOffset(0); }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
    if (level) qs.set('level', level);
    if (status) qs.set('status', status);
    if (category) qs.set('category', category);
    if (batch) qs.set('batch', batch);
    if (term) qs.set('q', term);
    try {
      const [d, l] = await Promise.all([req(`/api/admin/trivia/questions?${qs}`), req('/api/admin/trivia/levels')]);
      setData(d);
      setLevels(Array.isArray(l) ? l : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The questions could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req, level, status, category, batch, term, offset]);
  useEffect(() => { load(); }, [load]);

  async function publish(body, done) {
    try {
      const r = await req('/api/admin/trivia/publish', 'POST', body);
      toast.success(done(r.changed));
      setSelected(new Set());
      load();
    } catch (e) { toast.error(e.message || 'The questions could not be changed.'); }
  }

  async function remove(r) {
    const ok = await confirm({
      title: 'Delete this question?',
      message: `“${r.question}” leaves the game. To take it out for now, move it back to draft instead.`,
      confirmLabel: 'Delete question', irreversible: true,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/trivia/questions/${r.id}`, 'DELETE');
      toast.success('Question deleted.');
      load();
    } catch (e) { toast.error(e.message || 'The question could not be deleted.'); }
  }

  const levelName = (n) => levels.find((l) => l.level === n)?.name || '';
  const chosenBatch = data.batches.find((b) => b.batch === batch);
  const allOnPage = data.rows.length > 0 && data.rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allOnPage ? new Set() : new Set(data.rows.map((r) => r.id)));
  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const filtered = !!(level || status || category || batch || term);
  const selectCls = 'input h-8 w-auto py-0 text-[13px]';

  return (
    <Page>
      <SectionHeader base="/games" title="Questions"
        description={`${plural(data.total, 'question')} ${filtered ? 'match' : 'in all'}. Drafts stay out of the game until they are published.`}
        actions={<>
          <button type="button" onClick={() => setImporting(true)} className="btn-ghost"><Upload className="h-4 w-4" /> Import</button>
          <button type="button" onClick={() => setEditing('new')} className="btn-primary" disabled={!levels.length}><Plus className="h-4 w-4" /> New question</button>
        </>} />

      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-raised">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2.5">
          <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions, answers or references"
              aria-label="Search questions, answers or references" className="input h-8 py-0 pl-8 pr-7 text-[13px]" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-ink"><X className="h-3.5 w-3.5" /></button>
            )}
          </div>
          <label htmlFor="tq-f-level" className="sr-only">Level</label>
          <select id="tq-f-level" className={selectCls} value={level} onChange={(e) => setFilter('level', e.target.value)}>
            <option value="">All levels</option>
            {levels.map((l) => <option key={l.level} value={l.level}>{l.level}: {l.name}</option>)}
          </select>
          <label htmlFor="tq-f-cat" className="sr-only">Category</label>
          <select id="tq-f-cat" className={selectCls} value={category} onChange={(e) => setFilter('category', e.target.value)}>
            <option value="">All categories</option>
            <option value="-">No category</option>
            {data.categories.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
          </select>
          <label htmlFor="tq-f-batch" className="sr-only">Import batch</label>
          <select id="tq-f-batch" className={selectCls} value={batch} onChange={(e) => setFilter('batch', e.target.value)}>
            <option value="">All batches</option>
            {data.batches.map((b) => <option key={b.batch} value={b.batch}>{b.batch} ({b.draft} draft, {b.live} live)</option>)}
          </select>
          <Segmented label="Status" value={status} onChange={(v) => setFilter('status', v)}
            options={[{ value: '', label: 'All' }, { value: 'live', label: 'Live' }, { value: 'draft', label: 'Drafts' }]} />
        </div>

        {(chosenBatch || selected.size > 0) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-brand-50 px-3 py-2 text-[13px]" role="region" aria-label="Bulk actions">
            {selected.size > 0 ? (
              <>
                <span className="font-medium text-ink">{plural(selected.size, 'question')} selected</span>
                <button type="button" className="btn-primary btn-sm" onClick={() => publish({ ids: [...selected], status: 'live' }, (n) => `${plural(n, 'question')} now live.`)}>
                  <Send className="h-3.5 w-3.5" /> Publish
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => publish({ ids: [...selected], status: 'draft' }, (n) => `${plural(n, 'question')} back to draft.`)}>
                  <Undo2 className="h-3.5 w-3.5" /> Back to draft
                </button>
                <button type="button" onClick={() => setSelected(new Set())} className="btn-icon ml-auto" aria-label="Clear selection"><X className="h-4 w-4" /></button>
              </>
            ) : (
              <>
                <span className="text-ink">Batch <span className="font-medium">{chosenBatch.batch}</span>: {chosenBatch.draft} draft, {chosenBatch.live} live.</span>
                {chosenBatch.draft > 0 && (
                  <button type="button" className="btn-primary btn-sm ml-auto" onClick={() => publish({ batch: chosenBatch.batch, status: 'live' }, (n) => `${plural(n, 'question')} from “${chosenBatch.batch}” now live.`)}>
                    <Send className="h-3.5 w-3.5" /> Publish batch ({chosenBatch.draft})
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {loading && !data.rows.length ? <SkeletonRows rows={6} cols={4} />
          : error ? <EmptyState tone="error" title="The questions could not be loaded" description={error}
              action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
          : !data.rows.length ? (
            <EmptyState icon={HelpCircle} title={data.total || filtered ? 'No questions match' : 'No questions yet'}
              description={filtered ? 'Change the search or the filters.' : 'Import a reviewed CSV, or add a question yourself.'}
              action={!filtered && <button type="button" className="btn-primary btn-sm" onClick={() => setImporting(true)}><Upload className="h-3.5 w-3.5" /> Import</button>} />
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full text-[13px]" aria-label="Trivia questions" aria-busy={loading || undefined}>
                <thead>
                  <tr className="border-b border-zinc-200 bg-surface text-left text-[12px] font-medium text-zinc-500">
                    <th scope="col" className="w-10 px-3">
                      <input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all questions on this page" className="h-4 w-4 rounded border-zinc-300 accent-brand-600" />
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">Question</th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium sm:px-4 md:table-cell">Reference</th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium sm:px-4 lg:table-cell">Level</th>
                    <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">Status</th>
                    <th scope="col" className="w-10 px-1 sm:px-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {data.rows.map((r) => (
                    <tr key={r.id} className={`align-top ${selected.has(r.id) ? 'bg-brand-50' : 'hover:bg-zinc-50'}`}>
                      <td className="px-3 py-3">
                        <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select question ${r.id}`} className="h-4 w-4 rounded border-zinc-300 accent-brand-600" />
                      </td>
                      <td className="max-w-[520px] px-3 py-3 sm:px-4">
                        <button type="button" onClick={() => setEditing(r)} className="text-left font-medium text-ink hover:underline">{r.question}</button>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px]">
                          <span className="font-medium text-emerald-700"><span className="sr-only">Right answer: </span>✓ {r.correct}</span>
                          {(r.wrong || []).map((w) => <span key={w} className="text-zinc-500"><span className="sr-only">Wrong: </span>✗ {w}</span>)}
                        </div>
                        {(r.category || Object.keys(r.translations || {}).length > 0) && (
                          <div className="mt-1 text-[12px] text-zinc-500">
                            {[r.category, Object.keys(r.translations || {}).length ? `In ${Object.keys(r.translations).map(langName).join(', ')}` : null].filter(Boolean).join('. ')}
                          </div>
                        )}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-zinc-600 sm:px-4 md:table-cell">{r.bible_reference}</td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-zinc-600 sm:px-4 lg:table-cell">
                        {r.level}: {levelName(r.level)}<div className="text-[12px] text-zinc-500">Difficulty {r.difficulty}</div>
                      </td>
                      <td className="px-3 py-3 sm:px-4"><StatusBadge status={r.status}>{r.status === 'live' ? 'Live' : 'Draft'}</StatusBadge></td>
                      <td className="px-1 py-2 text-right sm:px-3">
                        <Menu label={`Actions for question ${r.id}`} width="w-48" trigger={(p) => (
                          <button {...p} className="btn-icon" aria-label={`Actions for question ${r.id}`}><MoreHorizontal className="h-4 w-4" /></button>
                        )}>
                          <MenuItem icon={Pencil} onSelect={() => setEditing(r)}>Edit</MenuItem>
                          {r.status === 'live'
                            ? <MenuItem icon={Undo2} onSelect={() => publish({ ids: [r.id], status: 'draft' }, () => 'Question moved back to draft.')}>Back to draft</MenuItem>
                            : <MenuItem icon={Send} onSelect={() => publish({ ids: [r.id], status: 'live' }, () => 'Question is live.')}>Publish</MenuItem>}
                          <MenuSeparator />
                          <MenuItem icon={Trash2} danger onSelect={() => remove(r)}>Delete</MenuItem>
                        </Menu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        {data.total > PAGE && (
          <div className="flex items-center justify-between gap-3 border-t border-zinc-200 px-4 py-2.5 text-[13px] text-zinc-500">
            <span className="tabular">{offset + 1}–{Math.min(offset + PAGE, data.total)} of {data.total.toLocaleString()}</span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn-ghost btn-sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))} aria-label="Previous page"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <span className="tabular px-2">Page {Math.floor(offset / PAGE) + 1} of {Math.ceil(data.total / PAGE)}</span>
              <button type="button" className="btn-ghost btn-sm" disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)} aria-label="Next page"><ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        )}
      </div>

      {editing && (
        <QuestionForm initial={editing === 'new' ? null : editing} levels={levels} categories={data.categories} defaultLevel={Number(level) || 1}
          req={req} toast={toast} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
      {importing && (
        <ImportModal req={req} toast={toast} onClose={() => setImporting(false)}
          onDone={(b) => { setImporting(false); setFilter('batch', b); }} />
      )}
    </Page>
  );
}
