// pages/games/TriviaLevels.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Games › Levels: the Bible Trivia levels. Each has a name, a difficulty, how
// many questions a round asks and how many must be right to pass, and can be
// turned off. The counts show how many questions are live and how many are
// still drafts. A level can only be deleted when it has no questions.
// API: /api/admin/trivia/levels (backend routes/trivia.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Plus, RefreshCcw, Pencil, Trash2, Power, ListChecks } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';

const formOf = (l, next) => (l ? {
  level: l.level, name: l.name || '', description: l.description || '', difficulty: l.difficulty ?? 1,
  round_size: l.round_size ?? 10, pass_mark: l.pass_mark ?? 7, active: l.active !== false, translations: l.translations || {},
} : {
  level: next, name: '', description: '', difficulty: Math.min(10, next), round_size: 10, pass_mark: 7, active: true, translations: {},
});

function LevelForm({ initial, next, req, toast, onClose, onSaved }) {
  const isNew = !initial;
  const [form, setForm] = useState(() => formOf(initial, next));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function save() {
    setSaving(true);
    setErrors({});
    const body = {
      name: form.name, description: form.description, difficulty: Number(form.difficulty),
      round_size: Number(form.round_size), pass_mark: Number(form.pass_mark), active: form.active,
      translations: compactTranslations(form.translations),
    };
    try {
      const saved = isNew
        ? await req('/api/admin/trivia/levels', 'POST', { ...body, level: Number(form.level) })
        : await req(`/api/admin/trivia/levels/${initial.level}`, 'PUT', body);
      toast.success(isNew ? `Level ${saved.level} added.` : 'Level saved.');
      onSaved();
    } catch (err) {
      setErrors(err.fields || {});
      toast.error(err.message || 'Could not save the level.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p className="mt-1 text-xs font-medium text-red-600">{errors[k]}</p> : null);
  const num = (k, label, min, max, hint) => (
    <div>
      <label className="label">{label}</label>
      <input className="input" type="number" min={min} max={max} value={form[k]} onChange={set(k)} />
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
      <Err k={k} />
    </div>
  );

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={isNew ? 'New level' : `Level ${initial.level}: ${initial.name}`}
      sub="The app plays a round of questions from this level and shuffles the answers."
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.name.trim()}>{saving ? 'Saving…' : isNew ? 'Add level' : 'Save'}</button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {isNew ? num('level', 'Level number', 1, 50) : null}
          <div className={isNew ? 'sm:col-span-2' : 'sm:col-span-3'}>
            <label className="label">Name</label>
            <input className="input" value={form.name} onChange={set('name')} placeholder="e.g. Master" />
            <Err k="name" />
          </div>
          {num('difficulty', 'Difficulty (1–10)', 1, 10)}
          {num('round_size', 'Questions per round', 3, 50)}
          {num('pass_mark', 'Right answers to pass', 1, 50, `Out of ${form.round_size || '…'}.`)}
          <div className="sm:col-span-3">
            <label className="label">Description (optional)</label>
            <input className="input" value={form.description} onChange={set('description')} placeholder="One line shown under the level name" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
          <input type="checkbox" checked={form.active} onChange={set('active')} /> On: shown in the app once it has enough live questions
        </label>
        <TranslationFields
          fields={[{ key: 'name', label: 'Name', type: 'text' }, { key: 'description', label: 'Description', type: 'text' }]}
          value={form.translations}
          onChange={(v) => setForm((f) => ({ ...f, translations: v }))}
          english={form}
        />
      </div>
    </Modal>
  );
}

export default function TriviaLevels() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // 'new' or a level row
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await req('/api/admin/trivia/levels');
      setLevels(Array.isArray(r) ? r : []);
    } catch (e) {
      toast.error(e.message || 'Could not load the levels.');
    } finally {
      setLoading(false);
    }
  }, [req, toast]);
  useEffect(() => { load(); }, [load]);

  async function toggle(l) {
    try {
      await req(`/api/admin/trivia/levels/${l.level}`, 'PUT', { active: !l.active });
      toast.success(l.active ? `Level ${l.level} is off.` : `Level ${l.level} is on.`);
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function remove() {
    try {
      await req(`/api/admin/trivia/levels/${deleting.level}`, 'DELETE');
      toast.success(`Level ${deleting.level} deleted.`);
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); setDeleting(null); }
  }

  const next = levels.length ? Math.max(...levels.map((l) => l.level)) + 1 : 1;
  const live = levels.reduce((n, l) => n + (l.live || 0), 0);
  const drafts = levels.reduce((n, l) => n + (l.draft || 0), 0);

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Games · Bible Trivia</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Levels</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            {levels.length} levels; {live} live question{live === 1 ? '' : 's'}, {drafts} draft{drafts === 1 ? '' : 's'}.
            {' '}A level appears in the app once it has at least a round of live questions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}><RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setEditing('new')} className="btn-primary" disabled={next > 50}><Plus className="h-4 w-4" /> New level</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading && !levels.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : !levels.length ? (
          <div className="py-16 text-center">
            <Layers className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">No levels yet</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular">
              <thead className="bg-zinc-25">
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5">Level</th>
                  <th className="px-5 py-2.5 text-right">Difficulty</th>
                  <th className="px-5 py-2.5 text-right">Round</th>
                  <th className="px-5 py-2.5 text-right">Pass mark</th>
                  <th className="px-5 py-2.5 text-right">Live</th>
                  <th className="px-5 py-2.5 text-right">Drafts</th>
                  <th className="px-5 py-2.5">In the app</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {levels.map((l) => {
                  const ready = l.live >= l.round_size;
                  return (
                    <tr key={l.level} className={`hover:bg-zinc-25 ${l.active ? '' : 'opacity-60'}`}>
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 font-bold text-ink">{l.level}</div>
                          <div className="min-w-0">
                            <div className="font-semibold text-ink">{l.name}</div>
                            {l.description && <div className="truncate text-xs text-zinc-500">{l.description}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-2.5 text-right">{l.difficulty}/10</td>
                      <td className="px-5 py-2.5 text-right">{l.round_size}</td>
                      <td className="px-5 py-2.5 text-right">{l.pass_mark}</td>
                      <td className="px-5 py-2.5 text-right font-semibold">{l.live}</td>
                      <td className="px-5 py-2.5 text-right text-zinc-600">{l.draft}</td>
                      <td className="px-5 py-2.5">
                        {!l.active ? <Badge variant="zinc">Off</Badge>
                          : ready ? <Badge variant="green">Playable</Badge>
                            : <Badge variant="amber">Needs {l.round_size - l.live} more live</Badge>}
                      </td>
                      <td className="px-5 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/games/questions?level=${l.level}`} className="btn-soft px-2.5 py-1.5 text-xs"><ListChecks className="h-3.5 w-3.5" /> Questions</Link>
                          <button onClick={() => toggle(l)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title={l.active ? 'Turn off' : 'Turn on'}><Power className="h-4 w-4" /></button>
                          <button onClick={() => setEditing(l)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => setDeleting(l)} disabled={l.live + l.draft > 0}
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent"
                            title={l.live + l.draft > 0 ? 'Only empty levels can be deleted' : 'Delete'}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <LevelForm initial={editing === 'new' ? null : editing} next={next} req={req} toast={toast}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
      <Modal
        open={!!deleting}
        size="sm"
        onClose={() => setDeleting(null)}
        title={deleting ? `Delete level ${deleting.level}?` : ''}
        sub="It has no questions. This can’t be undone."
        footer={(
          <>
            <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>Delete</button>
          </>
        )}
      >
        <p className="text-sm text-zinc-600">To hide a level for now, turn it off instead.</p>
      </Modal>
    </div>
  );
}
