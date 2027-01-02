// pages/games/TriviaLevels.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Bible Games › Levels: the Bible Trivia levels. Each has a name, a difficulty,
// how many questions a round asks and how many must be right to pass, and can
// be turned off. The counts show how many questions are live and how many are
// still drafts. A level can only be deleted when it has no questions.
// API: /api/admin/trivia/levels (backend routes/trivia.js).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, Plus, Pencil, Trash2, ListChecks } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Page } from '../../components/ui/PageHeader.jsx';
import SectionHeader from '../../components/ui/SectionHeader.jsx';
import Switch, { SwitchRow } from '../../components/ui/Switch.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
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
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  async function save(e) {
    e?.preventDefault();
    if (!form.name.trim()) return;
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
      toast.error(err.message || 'The level could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <p id={`lv-err-${k}`} className="mt-1 text-[12px] font-medium text-red-600">{errors[k]}</p> : null);
  const num = (k, label, min, max, hint) => (
    <div>
      <label htmlFor={`lv-${k}`} className="label">{label}</label>
      <input id={`lv-${k}`} className="input tabular" type="number" min={min} max={max} value={form[k]} onChange={set(k)}
        aria-invalid={errors[k] ? true : undefined} aria-describedby={errors[k] ? `lv-err-${k}` : undefined} />
      {hint && <p className="mt-1 text-[12px] text-zinc-500">{hint}</p>}
      <Err k={k} />
    </div>
  );

  return (
    <Sheet
      open
      size="lg"
      onClose={onClose}
      title={isNew ? 'New level' : `Level ${initial.level}: ${initial.name}`}
      sub="The app plays a round of questions from this level and shuffles the answers."
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="level-form" className="btn-primary" disabled={saving || !form.name.trim()}>
            {saving ? 'Saving…' : isNew ? 'Add level' : 'Save level'}
          </button>
        </>
      )}
    >
      <form id="level-form" onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {isNew ? num('level', 'Level number', 1, 50) : null}
          <div className={isNew ? 'sm:col-span-2' : 'sm:col-span-3'}>
            <label htmlFor="lv-name" className="label">Name</label>
            <input id="lv-name" className="input" value={form.name} onChange={set('name')} placeholder="Master"
              aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? 'lv-err-name' : undefined} />
            <Err k="name" />
          </div>
          {num('difficulty', 'Difficulty, 1 to 10', 1, 10)}
          {num('round_size', 'Questions per round', 3, 50)}
          {num('pass_mark', 'Right answers to pass', 1, 50, `Out of ${form.round_size || '…'}.`)}
          <div className="sm:col-span-3">
            <label htmlFor="lv-description" className="label">Description <span className="font-normal text-zinc-500">(optional)</span></label>
            <input id="lv-description" className="input" value={form.description} onChange={set('description')} placeholder="One line under the level name" />
          </div>
        </div>
        <SwitchRow id="lv-active" label="Show in the app" on={form.active} onChange={(v) => set('active')(v)}>
          The level appears once it has a full round of live questions.
        </SwitchRow>
        <TranslationFields
          fields={[{ key: 'name', label: 'Name', type: 'text' }, { key: 'description', label: 'Description', type: 'text' }]}
          value={form.translations}
          onChange={(v) => setForm((f) => ({ ...f, translations: v }))}
          english={form}
        />
      </form>
    </Sheet>
  );
}

export default function TriviaLevels() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // 'new' or a level row
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await req('/api/admin/trivia/levels');
      setLevels(Array.isArray(r) ? r : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The levels could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  async function toggle(l) {
    setBusy(l.level);
    try {
      await req(`/api/admin/trivia/levels/${l.level}`, 'PUT', { active: !l.active });
      toast.success(l.active ? `Level ${l.level} is off.` : `Level ${l.level} is on.`);
      await load();
    } catch (e) {
      toast.error(e.message || 'The level could not be changed.');
    } finally {
      setBusy(null);
    }
  }

  async function remove(l) {
    const ok = await confirm({
      title: `Delete level ${l.level}, “${l.name}”?`,
      message: 'It has no questions. To hide a level for now, turn it off instead.',
      confirmLabel: 'Delete level',
    });
    if (!ok) return;
    try {
      await req(`/api/admin/trivia/levels/${l.level}`, 'DELETE');
      toast.success(`Level ${l.level} deleted.`);
      load();
    } catch (e) { toast.error(e.message || 'The level could not be deleted.'); }
  }

  const next = levels.length ? Math.max(...levels.map((l) => l.level)) + 1 : 1;
  const live = levels.reduce((n, l) => n + (l.live || 0), 0);
  const drafts = levels.reduce((n, l) => n + (l.draft || 0), 0);

  const columns = [
    { id: 'level', header: 'Level', hideable: false, sortValue: (l) => l.level,
      cell: (l) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-100 tabular font-medium text-ink">{l.level}</span>
          <div className="min-w-0">
            <div className="font-medium text-ink">{l.name}</div>
            {l.description && <div className="truncate text-[12px] text-zinc-500">{l.description}</div>}
          </div>
        </div>
      ) },
    { id: 'difficulty', header: 'Difficulty', align: 'right', hideBelow: 'md', sortValue: (l) => l.difficulty, cell: (l) => `${l.difficulty} of 10` },
    { id: 'round', header: 'Round', align: 'right', hideBelow: 'lg', sortValue: (l) => l.round_size, cell: (l) => l.round_size },
    { id: 'pass', header: 'Pass mark', align: 'right', hideBelow: 'lg', sortValue: (l) => l.pass_mark, cell: (l) => l.pass_mark },
    { id: 'live', header: 'Live', align: 'right', hideBelow: 'sm', sortValue: (l) => l.live || 0, cell: (l) => <span className="font-medium text-ink">{l.live}</span> },
    { id: 'draft', header: 'Drafts', align: 'right', hideBelow: 'md', sortValue: (l) => l.draft || 0, cell: (l) => l.draft },
    { id: 'state', header: 'In the app', sortValue: (l) => (!l.active ? 0 : l.live >= l.round_size ? 2 : 1),
      cell: (l) => (!l.active ? <StatusBadge tone="neutral">Off</StatusBadge>
        : l.live >= l.round_size ? <StatusBadge tone="success">Playable</StatusBadge>
          : <StatusBadge tone="warning">Needs {l.round_size - l.live} more live</StatusBadge>) },
    { id: 'on', header: <span className="sr-only">On or off</span>, hideable: false, hideBelow: 'sm', className: 'w-14',
      cell: (l) => (
        <Switch size="sm" on={l.active} busy={busy === l.level} onChange={() => toggle(l)} label={`Show level ${l.level} in the app`} />
      ) },
  ];

  return (
    <Page>
      <SectionHeader base="/games" title="Levels"
        description={`${levels.length} levels; ${live} live question${live === 1 ? '' : 's'}, ${drafts} draft${drafts === 1 ? '' : 's'}. A level appears in the app once it has a full round of live questions.`}
        actions={<button type="button" onClick={() => setEditing('new')} className="btn-primary" disabled={next > 50}><Plus className="h-4 w-4" /> New level</button>} />

      <DataTable label="Trivia levels" columns={columns} rows={levels} loading={loading} error={error} onRetry={load}
        rowKey={(l) => l.level}
        searchText={(l) => `${l.level} ${l.name} ${l.description || ''}`} searchPlaceholder="Search levels"
        storageKey="trivia-levels" initialSort={{ id: 'level', dir: 'asc' }}
        onRowClick={(l) => setEditing(l)}
        rowActions={(l) => [
          { label: 'Questions', icon: ListChecks, onSelect: () => navigate(`/games/questions?level=${l.level}`) },
          { label: 'Edit', icon: Pencil, onSelect: () => setEditing(l) },
          { label: 'Delete', icon: Trash2, danger: true, disabled: l.live + l.draft > 0,
            hint: l.live + l.draft > 0 ? 'Has questions' : undefined, onSelect: () => remove(l) },
        ]}
        empty={{ icon: Layers, title: 'No levels yet', description: 'Add the first level, then write or import its questions.',
          action: <button type="button" onClick={() => setEditing('new')} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New level</button> }} />

      {editing && (
        <LevelForm initial={editing === 'new' ? null : editing} next={next} req={req} toast={toast}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </Page>
  );
}
