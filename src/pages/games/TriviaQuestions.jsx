// pages/games/TriviaQuestions.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Games › Questions: every Bible Trivia question, filtered by level, status,
// category, import batch or words. Each has the right answer, three wrong ones
// (the app shuffles all four), a Bible reference, and optional Yoruba / Igbo /
// Hausa versions. Import (CSV or JSON) checks the whole file first: Preview
// shows new questions, ones already in the game (skipped) and any problem;
// imported questions are drafts until their batch is published.
// API: /api/admin/trivia/questions, /import, /publish (backend routes/trivia.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  HelpCircle, Plus, RefreshCcw, Search, Pencil, Trash2, Upload, FileUp, Send, Undo2, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { TRANS_LANGS } from '../../constants.js';

const PAGE = 50;
const CSV_HEADER = 'level,difficulty,category,question,correct,wrong1,wrong2,wrong3,bible_reference,yo,ig,ha';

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
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setWrong = (i) => (e) => setForm((f) => ({ ...f, wrong: f.wrong.map((w, j) => (j === i ? e.target.value : w)) }));

  async function save() {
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
      toast.error(err.message || 'Could not save the question.');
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
      title={isNew ? 'New question' : `Edit question #${initial.id}`}
      sub="Write the right answer and three wrong ones. The app shuffles their order every time."
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.question.trim()}>{saving ? 'Saving…' : isNew ? 'Add question' : 'Save'}</button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="label">Level</label>
            <select className="input" value={form.level} onChange={set('level')}>
              {levels.map((l) => <option key={l.level} value={l.level}>{l.level} · {l.name}</option>)}
            </select>
            <Err k="level" />
          </div>
          <div>
            <label className="label">Difficulty (1–10)</label>
            <input className="input" type="number" min={1} max={10} value={form.difficulty} onChange={set('difficulty')} placeholder="Level’s" />
            <Err k="difficulty" />
          </div>
          <div>
            <label className="label">Category</label>
            <input className="input" list="trivia-categories" value={form.category} onChange={set('category')} placeholder="e.g. Prophets" />
            <datalist id="trivia-categories">{categories.map((c) => <option key={c.name} value={c.name} />)}</datalist>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              <option value="draft">Draft (hidden)</option>
              <option value="live">Live in the game</option>
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="label">Question</label>
            <textarea className="input min-h-[70px]" value={form.question} onChange={set('question')} placeholder="e.g. Who built the ark?" />
            <Err k="question" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Right answer</label>
            <input className="input border-emerald-300" value={form.correct} onChange={set('correct')} />
            <Err k="correct" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Bible reference</label>
            <input className="input" value={form.bible_reference} onChange={set('bible_reference')} placeholder="e.g. Genesis 6:14" />
            <Err k="bible_reference" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className={i === 2 ? 'sm:col-span-2' : 'sm:col-span-1'}>
              <label className="label">Wrong answer {i + 1}</label>
              <input className="input" value={form.wrong[i]} onChange={setWrong(i)} />
            </div>
          ))}
          <div className="sm:col-span-4 -mt-2"><Err k="wrong" /></div>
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
      </div>
    </Modal>
  );
}

const ACTION = { create: ['green', 'New'], duplicate: ['zinc', 'Already in game'], error: ['red', 'Problem'] };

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
      toast.error(e instanceof SyntaxError ? 'That JSON can’t be read. Check the file.' : (e.message || 'Import failed.'));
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
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-soft" onClick={() => run(true)} disabled={busy || !text.trim()}>{busy && !ready ? 'Checking…' : 'Preview'}</button>
          <button className="btn-primary" onClick={() => run(false)} disabled={busy || !ready}>
            {ready ? `Import ${preview.create} as drafts` : 'Import'}
          </button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={pick} />
          <button className="btn-soft" onClick={() => fileRef.current?.click()}><FileUp className="h-4 w-4" /> Choose file</button>
          <span className="text-sm text-zinc-500">{fileName || 'or paste below'}</span>
          <div className="ml-auto flex items-center gap-2">
            <label className="text-sm text-zinc-600">Batch</label>
            <input className="input w-56" value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="e.g. levels-6-10" />
          </div>
        </div>
        <textarea className="input min-h-[110px] font-mono text-[12px]" value={text}
          onChange={(e) => { setText(e.target.value); setPreview(null); }}
          placeholder={`${CSV_HEADER}\n6,6,Prophets,Which prophet saw a valley of dry bones?,Ezekiel,Daniel,Isaiah,Hosea,Ezekiel 37:1,"… | … | … | … | …",,`} />
        <p className="text-xs text-zinc-500">
          CSV columns: <span className="font-mono">{CSV_HEADER}</span>. A language column holds the five texts in order, separated by “ | ”: question | right | wrong | wrong | wrong.
        </p>
        {preview && (
          <div>
            <div className="mb-2 flex flex-wrap gap-2 text-sm">
              <Badge variant="green">{preview.create} new</Badge>
              <Badge variant="zinc">{preview.duplicate} already in the game</Badge>
              {preview.errors ? <Badge variant="red">{preview.errors} with problems</Badge> : null}
              {Object.entries(preview.by_level || {}).map(([l, n]) => <Badge key={l} variant="blue">Level {l}: {n}</Badge>)}
            </div>
            {preview.errors ? <p className="mb-2 text-sm font-medium text-red-600">Fix the rows marked “Problem” and preview again. Nothing has been imported.</p> : null}
            <div className="max-h-[320px] overflow-auto rounded-lg ring-1 ring-zinc-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-zinc-25">
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-3 py-2">Row</th><th className="px-3 py-2">Lvl</th><th className="px-3 py-2">Question</th><th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {shown.map((r) => (
                    <tr key={r.line} className={r.errors ? 'bg-red-50/50' : ''}>
                      <td className="px-3 py-1.5 text-zinc-500">{r.line}</td>
                      <td className="px-3 py-1.5 text-zinc-500">{r.level ?? '—'}</td>
                      <td className="px-3 py-1.5">
                        <div className="text-ink">{r.question || <span className="text-zinc-400">(no question)</span>}</div>
                        <div className="text-xs text-zinc-500">{r.bible_reference}{r.languages?.length ? ` · ${r.languages.join(', ').toUpperCase()}` : ''}</div>
                        {r.errors && <div className="text-xs text-red-600">{Object.values(r.errors).join(' ')}</div>}
                      </td>
                      <td className="px-3 py-1.5 text-right"><Badge variant={ACTION[r.action][0]}>{ACTION[r.action][1]}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.rows.length > shown.length && <p className="mt-1 text-xs text-zinc-500">Showing {shown.length} of {preview.rows.length} rows (problems first).</p>}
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
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null); // 'new' or a question
  const [deleting, setDeleting] = useState(null);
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
    } catch (e) {
      toast.error(e.message || 'Could not load the questions.');
    } finally {
      setLoading(false);
    }
  }, [req, toast, level, status, category, batch, term, offset]);
  useEffect(() => { load(); }, [load]);

  async function publish(body, done) {
    try {
      const r = await req('/api/admin/trivia/publish', 'POST', body);
      toast.success(done(r.changed));
      setSelected(new Set());
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function remove() {
    try {
      await req(`/api/admin/trivia/questions/${deleting.id}`, 'DELETE');
      toast.success('Question deleted.');
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); }
  }

  const levelName = (n) => levels.find((l) => l.level === n)?.name || '';
  const chosenBatch = data.batches.find((b) => b.batch === batch);
  const allOnPage = data.rows.length > 0 && data.rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allOnPage ? new Set() : new Set(data.rows.map((r) => r.id)));
  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Games · Bible Trivia</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Questions</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            {plural(data.total, 'question')} {level || status || category || batch || term ? 'match' : 'in all'}. Drafts stay out of the game until they are published.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}><RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setImporting(true)} className="btn-soft"><Upload className="h-4 w-4" /> Import</button>
          <button onClick={() => setEditing('new')} className="btn-primary" disabled={!levels.length}><Plus className="h-4 w-4" /> New question</button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions, answers or references" />
        </div>
        <select className="input w-auto" value={level} onChange={(e) => setFilter('level', e.target.value)}>
          <option value="">All levels</option>
          {levels.map((l) => <option key={l.level} value={l.level}>{l.level} · {l.name}</option>)}
        </select>
        <select className="input w-auto" value={category} onChange={(e) => setFilter('category', e.target.value)}>
          <option value="">All categories</option>
          <option value="-">No category</option>
          {data.categories.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
        </select>
        <select className="input w-auto" value={batch} onChange={(e) => setFilter('batch', e.target.value)}>
          <option value="">All batches</option>
          {data.batches.map((b) => <option key={b.batch} value={b.batch}>{b.batch} ({b.draft} draft, {b.live} live)</option>)}
        </select>
        <div className="flex rounded-lg bg-white p-0.5 text-sm ring-1 ring-zinc-200">
          {[['', 'All'], ['live', 'Live'], ['draft', 'Drafts']].map(([v, l]) => (
            <button key={l} onClick={() => setFilter('status', v)}
              className={`rounded-md px-3 py-1.5 font-semibold ${status === v ? 'bg-zinc-150 text-ink' : 'text-zinc-500'}`}>{l}</button>
          ))}
        </div>
      </div>

      {(chosenBatch || selected.size > 0) && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-blue-50 px-4 py-2.5 text-sm text-blue-900 ring-1 ring-blue-100">
          {selected.size > 0 ? (
            <>
              <span className="font-semibold">{plural(selected.size, 'question')} selected</span>
              <button className="btn-primary ml-auto py-1.5 text-xs" onClick={() => publish({ ids: [...selected], status: 'live' }, (n) => `${plural(n, 'question')} now live.`)}><Send className="h-3.5 w-3.5" /> Publish</button>
              <button className="btn-soft py-1.5 text-xs" onClick={() => publish({ ids: [...selected], status: 'draft' }, (n) => `${plural(n, 'question')} back to draft.`)}><Undo2 className="h-3.5 w-3.5" /> Back to draft</button>
            </>
          ) : (
            <>
              <span>Batch <span className="font-semibold">{chosenBatch.batch}</span>: {chosenBatch.draft} draft, {chosenBatch.live} live.</span>
              {chosenBatch.draft > 0 && (
                <button className="btn-primary ml-auto py-1.5 text-xs" onClick={() => publish({ batch: chosenBatch.batch, status: 'live' }, (n) => `${plural(n, 'question')} from “${chosenBatch.batch}” now live.`)}>
                  <Send className="h-3.5 w-3.5" /> Publish batch ({chosenBatch.draft})
                </button>
              )}
            </>
          )}
        </div>
      )}

      <div className="card overflow-hidden">
        {loading && !data.rows.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : !data.rows.length ? (
          <div className="py-16 text-center">
            <HelpCircle className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">{data.total || level || status || category || batch || term ? 'No questions match' : 'No questions yet'}</div>
            <div className="mt-1 text-xs text-zinc-500">{level || status || category || batch || term ? 'Change the search or filters.' : 'Use “Import” with a reviewed CSV, or add one with “New question”.'}</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-25">
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="w-8 px-4 py-2.5"><input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all on this page" /></th>
                  <th className="px-3 py-2.5">Question</th>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Level</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data.rows.map((r) => (
                  <tr key={r.id} className="align-top hover:bg-zinc-25">
                    <td className="px-4 py-2.5"><input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select question ${r.id}`} /></td>
                    <td className="max-w-[460px] px-3 py-2.5">
                      <div className="font-medium text-ink">{r.question}</div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                        <span className="font-semibold text-emerald-700">✓ {r.correct}</span>
                        {(r.wrong || []).map((w) => <span key={w} className="text-zinc-500">✗ {w}</span>)}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {r.category && <Badge variant="violet">{r.category}</Badge>}
                        {Object.keys(r.translations || {}).map((l) => <Badge key={l} variant="teal">{l.toUpperCase()}</Badge>)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-zinc-600">{r.bible_reference}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-zinc-600">{r.level} · {levelName(r.level)}<div className="text-xs text-zinc-400">difficulty {r.difficulty}</div></td>
                    <td className="px-3 py-2.5">{r.status === 'live' ? <Badge variant="green">Live</Badge> : <Badge variant="amber">Draft</Badge>}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => publish({ ids: [r.id], status: r.status === 'live' ? 'draft' : 'live' }, () => (r.status === 'live' ? 'Back to draft.' : 'Question is live.'))}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title={r.status === 'live' ? 'Back to draft' : 'Publish'}>
                          {r.status === 'live' ? <Undo2 className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                        </button>
                        <button onClick={() => setEditing(r)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setDeleting(r)} className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.total > PAGE && (
          <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5 text-sm text-zinc-600">
            <span>{offset + 1}–{Math.min(offset + PAGE, data.total)} of {data.total}</span>
            <div className="flex gap-1">
              <button className="btn-ghost py-1" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}><ChevronLeft className="h-4 w-4" /> Previous</button>
              <button className="btn-ghost py-1" disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)}>Next <ChevronRight className="h-4 w-4" /></button>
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
      <Modal
        open={!!deleting}
        size="sm"
        onClose={() => setDeleting(null)}
        title="Delete this question?"
        sub={deleting ? `“${deleting.question}” will be removed from the game. This can’t be undone.` : ''}
        footer={(
          <>
            <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>Delete</button>
          </>
        )}
      >
        <p className="text-sm text-zinc-600">To take it out of the game for now, move it back to draft instead.</p>
      </Modal>
    </div>
  );
}
