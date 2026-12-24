// pages/archive/ArchiveCategories.jsx
// ─────────────────────────────────────────────────────────────────────────────
// GOFAMINT Archive › Categories: the shelves the app groups archive books by
// (Evangelism, Prayer, GOFAMINT Bylaws…). Add, rename, give an icon, hide,
// reorder, delete (only when empty). The app shows them in this order.
// API: /api/admin/archive/categories.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderTree, Plus, RefreshCcw, Pencil, Trash2, ChevronUp, ChevronDown, Eye, EyeOff,
  Megaphone, HandHeart, Scale, Shield, Footprints, BookOpen, Flame, Home, Sparkles, Landmark, Library, Crown,
} from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import Badge from '../../components/Badge.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';

// The app draws the same icon for each key (components/archive/CategoryIcon.js).
export const CATEGORY_ICONS = {
  megaphone: Megaphone, hands: HandHeart, scale: Scale, shield: Shield, footprints: Footprints,
  book: BookOpen, flame: Flame, home: Home, sparkles: Sparkles, landmark: Landmark,
  library: Library, crown: Crown,
};

function CategoryForm({ initial, req, toast, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState({
    name: initial?.name || '', description: initial?.description || '',
    icon: initial?.icon || 'book', active: initial?.active !== false, translations: initial?.translations || {},
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  async function save() {
    setSaving(true);
    const body = { ...form, translations: compactTranslations(form.translations) };
    try {
      if (isNew) await req('/api/admin/archive/categories', 'POST', body);
      else await req(`/api/admin/archive/categories/${initial.id}`, 'PUT', body);
      toast.success(isNew ? 'Category added.' : 'Category saved.');
      onSaved();
    } catch (e) {
      toast.error(e.message || 'Could not save the category.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={isNew ? 'New category' : `Edit “${initial.name}”`}
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || !form.name.trim()}>{saving ? 'Saving…' : 'Save'}</button>
        </>
      )}
    >
      <div className="space-y-4">
        <div>
          <label className="label">Name</label>
          <input className="input" value={form.name} onChange={set('name')} placeholder="e.g. Christian Education" />
        </div>
        <div>
          <label className="label">Description (optional)</label>
          <textarea className="input min-h-[70px]" value={form.description} onChange={set('description')} placeholder="One line shown under the category name in the app" />
        </div>
        <div>
          <label className="label">Icon</label>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CATEGORY_ICONS).map(([k, Icon]) => (
              <button key={k} type="button" onClick={() => set('icon')(k)} title={k}
                className={`flex h-10 w-10 items-center justify-center rounded-lg ring-1 ${form.icon === k ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-zinc-600 ring-zinc-200 hover:bg-zinc-50'}`}>
                <Icon className="h-5 w-5" />
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active')(e.target.checked)} />
          Show in the app
        </label>
        <TranslationFields
          fields={[
            { key: 'name', label: 'Name', type: 'text' },
            { key: 'description', label: 'Description', type: 'textarea', minH: 60 },
          ]}
          value={form.translations}
          onChange={(next) => setForm((f) => ({ ...f, translations: next }))}
          english={form}
        />
      </div>
    </Modal>
  );
}

export default function ArchiveCategories() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await req('/api/admin/archive/categories');
      setRows(Array.isArray(r) ? r : []);
    } catch (e) {
      toast.error(e.message || 'Could not load categories.');
    } finally {
      setLoading(false);
    }
  }, [req, toast]);
  useEffect(() => { load(); }, [load]);

  async function move(from, to) {
    if (to < 0 || to >= rows.length) return;
    const next = rows.slice();
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    const before = rows;
    setRows(next);
    try {
      await req('/api/admin/archive/categories/order', 'PUT', { ids: next.map((c) => c.id) });
    } catch (e) {
      setRows(before);
      toast.error(e.message || 'Could not save the order.');
    }
  }

  async function toggle(c) {
    try {
      await req(`/api/admin/archive/categories/${c.id}`, 'PUT', { active: !c.active });
      load();
    } catch (e) { toast.error(e.message); }
  }

  async function remove() {
    try {
      await req(`/api/admin/archive/categories/${deleting.id}`, 'DELETE');
      toast.success('Category deleted.');
      setDeleting(null);
      load();
    } catch (e) { toast.error(e.message); }
  }

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">GOFAMINT Archive</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Categories</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            The shelves of the Archive in the app, in this order. Hidden categories and their books don’t show in the app.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New category</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading && !rows.length ? <div className="p-8 text-sm text-zinc-500">Loading…</div> : rows.length === 0 ? (
          <div className="py-16 text-center">
            <FolderTree className="mx-auto h-8 w-8 text-zinc-300" />
            <div className="mt-3 text-sm font-semibold text-zinc-700">No categories</div>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {rows.map((c, i) => {
              const Icon = CATEGORY_ICONS[c.icon] || BookOpen;
              return (
                <li key={c.id} className={`flex items-center gap-3 px-4 py-3 hover:bg-zinc-25 ${c.active ? '' : 'opacity-60'}`}>
                  <span className="w-6 text-right text-xs font-bold text-zinc-400">{i + 1}</span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><Icon className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-semibold text-ink">
                      <span className="truncate">{c.name}</span>
                      {!c.active && <Badge variant="zinc">Hidden</Badge>}
                    </div>
                    <div className="truncate text-xs text-zinc-500">{c.book_count} book{c.book_count === 1 ? '' : 's'}{c.description ? ` · ${c.description}` : ''}</div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button onClick={() => move(i, i - 1)} disabled={i === 0} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" title="Move up"><ChevronUp className="h-4 w-4" /></button>
                    <button onClick={() => move(i, i + 1)} disabled={i === rows.length - 1} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" title="Move down"><ChevronDown className="h-4 w-4" /></button>
                    <button onClick={() => toggle(c)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title={c.active ? 'Hide' : 'Show'}>
                      {c.active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                    <button onClick={() => setEditing(c)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100" title="Rename"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => setDeleting(c)} disabled={c.book_count > 0}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent"
                      title={c.book_count > 0 ? 'Move its books first' : 'Delete'}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {editing && (
        <CategoryForm initial={editing.id ? editing : null} req={req} toast={toast}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
      <Modal
        open={!!deleting}
        size="sm"
        onClose={() => setDeleting(null)}
        title="Delete this category?"
        sub={deleting ? `“${deleting.name}” will be removed. It has no books.` : ''}
        footer={(
          <>
            <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>Delete</button>
          </>
        )}
      >
        <p className="text-sm text-zinc-600">To keep it for later, hide it instead.</p>
      </Modal>
    </div>
  );
}
