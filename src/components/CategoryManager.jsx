// components/CategoryManager.jsx
// ─────────────────────────────────────────────────────────────────────────────
// The categories of an admin-written section (GOFAMINT Archive, Church
// Courses): add, rename, give an icon, hide, reorder, delete (only when
// empty). The app shows them in this order.
//   base     the section's nav base, e.g. /archive (for the header tabs)
//   path     e.g. /api/admin/archive/categories (GET/POST, PUT /order, PUT/DELETE /:id)
//   count    the row field holding how many items it has, e.g. book_count
//   noun     what it holds, singular: 'book', 'course'
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderTree, Plus, Pencil, Trash2, ChevronUp, ChevronDown, MoreHorizontal,
  Megaphone, HandHeart, Scale, Shield, Footprints, BookOpen, Flame, Home, Sparkles, Landmark, Library, Crown,
} from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from './Toast.jsx';
import Sheet from './ui/Sheet.jsx';
import { Page } from './ui/PageHeader.jsx';
import SectionHeader from './ui/SectionHeader.jsx';
import Menu, { MenuItem, MenuSeparator } from './ui/Menu.jsx';
import Switch, { SwitchRow } from './ui/Switch.jsx';
import EmptyState from './ui/EmptyState.jsx';
import { SkeletonRows } from './ui/Skeleton.jsx';
import StatusBadge from './ui/StatusBadge.jsx';
import { useConfirm } from './ui/ConfirmDialog.jsx';
import TranslationFields, { compactTranslations } from './TranslationFields.jsx';

// The app draws the same icon for each key (NewGospelarUi components/archive/CategoryIcon.js).
export const CATEGORY_ICONS = {
  megaphone: Megaphone, hands: HandHeart, scale: Scale, shield: Shield, footprints: Footprints,
  book: BookOpen, flame: Flame, home: Home, sparkles: Sparkles, landmark: Landmark,
  library: Library, crown: Crown,
};

const ICON_NAMES = {
  megaphone: 'Megaphone', hands: 'Praying hands', scale: 'Scale', shield: 'Shield', footprints: 'Footprints',
  book: 'Book', flame: 'Flame', home: 'House', sparkles: 'Sparkles', landmark: 'Landmark', library: 'Library', crown: 'Crown',
};

function CategoryForm({ path, initial, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState({
    name: initial?.name || '', description: initial?.description || '',
    icon: initial?.icon || 'book', active: initial?.active !== false, translations: initial?.translations || {},
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  async function save(e) {
    e?.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const body = { ...form, translations: compactTranslations(form.translations) };
    try {
      if (isNew) await req(path, 'POST', body);
      else await req(`${path}/${initial.id}`, 'PUT', body);
      toast.success(isNew ? 'Category added.' : 'Category saved.');
      onSaved();
    } catch (err) {
      toast.error(err.message || 'The category could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      size="lg"
      title={isNew ? 'New category' : initial.name}
      sub={isNew ? 'It shows in the app in the last place until you move it.' : 'Rename it, change its icon, or hide it.'}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="category-form" className="btn-primary" disabled={saving || !form.name.trim()}>
            {saving ? 'Saving…' : isNew ? 'Add category' : 'Save category'}
          </button>
        </>
      )}
    >
      <form id="category-form" onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="category-name" className="label">Name</label>
          <input id="category-name" className="input" value={form.name} onChange={set('name')} placeholder="Christian Education" />
        </div>
        <div>
          <label htmlFor="category-description" className="label">Description <span className="font-normal text-zinc-500">(optional)</span></label>
          <textarea id="category-description" className="input min-h-[70px]" value={form.description} onChange={set('description')}
            placeholder="One line under the category name in the app" />
        </div>
        <fieldset>
          <legend className="label">Icon</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Icon">
            {Object.entries(CATEGORY_ICONS).map(([k, Icon]) => {
              const on = form.icon === k;
              return (
                <button key={k} type="button" role="radio" aria-checked={on} aria-label={ICON_NAMES[k] || k} title={ICON_NAMES[k] || k}
                  onClick={() => set('icon')(k)}
                  className={`flex h-10 w-10 items-center justify-center rounded-md border transition-colors ${
                    on ? 'border-brand-600 bg-brand-600 text-[#fff]' : 'border-zinc-200 bg-raised text-zinc-600 hover:bg-zinc-50'}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </fieldset>
        <SwitchRow id="category-active" label="Show in the app" on={form.active} onChange={(v) => set('active')(v)}>
          A hidden category and everything in it stay out of the app.
        </SwitchRow>
        <TranslationFields
          fields={[
            { key: 'name', label: 'Name', type: 'text' },
            { key: 'description', label: 'Description', type: 'textarea', minH: 60 },
          ]}
          value={form.translations}
          onChange={(next) => setForm((f) => ({ ...f, translations: next }))}
          english={form}
        />
      </form>
    </Sheet>
  );
}

export default function CategoryManager({ base, path, count, noun, intro }) {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await req(path);
      setRows(Array.isArray(r) ? r : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The categories could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [path, req]);
  useEffect(() => { load(); }, [load]);

  async function move(from, to) {
    if (to < 0 || to >= rows.length) return;
    const next = rows.slice();
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    const before = rows;
    setRows(next);
    try {
      await req(`${path}/order`, 'PUT', { ids: next.map((c) => c.id) });
    } catch (e) {
      setRows(before);
      toast.error(e.message || 'The new order could not be saved.');
    }
  }

  async function toggle(c) {
    setBusyId(c.id);
    try {
      await req(`${path}/${c.id}`, 'PUT', { active: !c.active });
      toast.success(c.active ? `${c.name} is hidden from the app.` : `${c.name} is shown in the app.`);
      await load();
    } catch (e) {
      toast.error(e.message || 'The category could not be changed.');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(c) {
    const ok = await confirm({
      title: `Delete the category “${c.name}”?`,
      message: `It has no ${noun}s. To keep it for later, hide it instead.`,
      confirmLabel: 'Delete category',
    });
    if (!ok) return;
    try {
      await req(`${path}/${c.id}`, 'DELETE');
      toast.success(`${c.name} deleted.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The category could not be deleted.');
    }
  }

  const plural = (n) => `${n} ${noun}${n === 1 ? '' : 's'}`;
  const newBtn = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New category</button>;

  return (
    <Page>
      <SectionHeader base={base} title="Categories" description={intro} actions={newBtn} />

      <div className="card overflow-hidden">
        {loading && !rows.length ? <SkeletonRows rows={4} cols={3} />
          : error ? <EmptyState tone="error" title="The categories could not be loaded" description={error}
              action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
          : rows.length === 0 ? <EmptyState icon={FolderTree} title="No categories yet"
              description={`Add a category to group ${noun}s in the app.`}
              action={<button type="button" onClick={() => setEditing({})} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New category</button>} />
          : (
            <ol className="divide-y divide-zinc-200" aria-label="Categories, in the order the app shows them">
              {rows.map((c, i) => {
                const Icon = CATEGORY_ICONS[c.icon] || BookOpen;
                const n = c[count] || 0;
                return (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-5 text-right text-[12px] tabular text-zinc-500" aria-hidden="true">{i + 1}</span>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${c.active ? 'bg-brand-50 text-brand-700' : 'bg-zinc-100 text-zinc-500'}`}>
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <button type="button" onClick={() => setEditing(c)} className="min-w-0 flex-1 text-left">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-ink">{c.name}</span>
                        {!c.active && <StatusBadge tone="neutral">Hidden</StatusBadge>}
                      </div>
                      <div className="truncate text-[13px] text-zinc-500">{plural(n)}{c.description ? `. ${c.description}` : ''}</div>
                    </button>
                    <Switch size="sm" on={c.active} busy={busyId === c.id} onChange={() => toggle(c)}
                      label={`Show ${c.name} in the app`} />
                    <div className="flex items-center">
                      <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${c.name} up`}
                        className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30"><ChevronUp className="h-4 w-4" /></button>
                      <button type="button" onClick={() => move(i, i + 1)} disabled={i === rows.length - 1} aria-label={`Move ${c.name} down`}
                        className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30"><ChevronDown className="h-4 w-4" /></button>
                      <Menu label={`Actions for ${c.name}`} trigger={(p) => (
                        <button type="button" {...p} aria-label={`Actions for ${c.name}`} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-ink">
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      )}>
                        <MenuItem icon={Pencil} onSelect={() => setEditing(c)}>Edit</MenuItem>
                        <MenuSeparator />
                        <MenuItem icon={Trash2} danger disabled={n > 0} hint={n > 0 ? `Move its ${plural(n)} first` : undefined}
                          onSelect={() => remove(c)}>Delete</MenuItem>
                      </Menu>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
      </div>

      {editing && (
        <CategoryForm path={path} initial={editing.id ? editing : null} req={req} toast={toast}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </Page>
  );
}
