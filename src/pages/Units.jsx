import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Library, BookOpen } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/ui/Sheet.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import { Page } from '../components/ui/PageHeader.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import TranslationFields from '../components/TranslationFields.jsx';
import { SundaySchoolHeader, ClassPicker, useClassChoice, classLabel } from '../components/SundaySchool.jsx';
import { CATEGORIES, TRANS_LANGS } from '../constants.js';

export default function Units() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [activeCat, setActiveCat] = useClassChoice();
  const [rows, setRows]           = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [editing, setEditing]     = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await req(`/api/units?category=${activeCat}`);
      setRows(Array.isArray(data) ? data : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The units could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req, activeCat]);

  useEffect(() => { load(); }, [load]);

  const onDelete = async (u) => {
    const ok = await confirm({
      title: `Delete the unit “${u.title}”?`,
      message: 'Every lesson in this unit, and their quiz questions, are deleted with it.',
      confirmLabel: 'Delete unit', typeToConfirm: u.id, irreversible: true,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/units/${u.id}`, 'DELETE');
      toast.success(`${u.title} deleted.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The unit could not be deleted.');
    }
  };

  const openEdit = async (u) => {
    // The admin endpoint carries the translations, so the form starts filled.
    try {
      const full = await req(`/api/admin/units/${u.id}`);
      setEditing(full);
    } catch (e) {
      toast.error(e.message || 'The unit could not be opened.');
    }
  };

  const newUnit = () => setEditing({ category_id: activeCat });

  const columns = [
    { id: 'title', header: 'Unit', hideable: false, sortValue: (u) => u.title,
      cell: (u) => (
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: u.color || '#94A3B8' }} aria-hidden="true" />
          <div className="min-w-0">
            <div className="font-medium text-ink">{u.title}</div>
            {u.description && <div className="mt-0.5 line-clamp-1 text-[12px] text-zinc-500">{u.description}</div>}
          </div>
        </div>
      ) },
    { id: 'range', header: 'Lessons', hideBelow: 'sm', sortValue: (u) => u.lesson_range || '', cell: (u) => u.lesson_range || '—' },
    { id: 'id', header: 'ID', hideBelow: 'md', sortValue: (u) => u.id,
      cell: (u) => <code className="font-mono text-[12px] text-zinc-500">{u.id}</code> },
    { id: 'sort', header: 'Order', align: 'right', hideBelow: 'md', sortValue: (u) => u.sort_order ?? 1, cell: (u) => u.sort_order ?? 1 },
  ];

  return (
    <Page>
      <SundaySchoolHeader title="Units"
        description="Each age group’s curriculum is split into units. Lessons live inside a unit."
        actions={<button type="button" onClick={newUnit} className="btn-primary"><Plus className="h-4 w-4" /> New unit</button>} />

      <DataTable label={`${classLabel(activeCat)} units`} columns={columns} rows={rows} loading={loading} error={error} onRetry={load}
        searchText={(u) => `${u.id} ${u.title} ${u.description || ''}`} searchPlaceholder="Search units" storageKey="units"
        initialSort={{ id: 'sort', dir: 'asc' }}
        filters={<ClassPicker value={activeCat} onChange={setActiveCat} />}
        onRowClick={openEdit}
        rowActions={(u) => [
          { label: 'Edit', icon: Pencil, onSelect: () => openEdit(u) },
          { label: 'See its lessons', icon: BookOpen, to: `/sunday-school/lessons?unit=${encodeURIComponent(u.id)}` },
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(u) },
        ]}
        empty={{ icon: Library, title: `No ${classLabel(activeCat).toLowerCase()} units yet`,
          description: 'Create the first unit, then add its lessons.',
          action: <button type="button" onClick={newUnit} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New unit</button> }} />

      {editing && (
        <UnitModal
          initial={editing}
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

function UnitModal({ initial, activeCat, onClose, onSaved, req, toast }) {
  const isEdit = !!initial.id && !!initial.title;
  const initialNum = (initial.id || '').split('_unit_')[1] || '1';
  const [num, setNum]           = useState(initialNum);
  const [cat, setCat]           = useState(initial.category_id || activeCat);
  const [id, setId]             = useState(initial.id || `${activeCat}_unit_${initialNum}`);
  const [idDirty, setIdDirty]   = useState(false);
  const [title, setTitle]       = useState(initial.title || '');
  const [desc, setDesc]         = useState(initial.description || '');
  const [range, setRange]       = useState(initial.lesson_range || '');
  const [color, setColor]       = useState(initial.color || CATEGORIES.find((c) => c.id === (initial.category_id || activeCat))?.color || '#7C3AED');
  const [sort, setSort]         = useState(initial.sort_order ?? 1);
  const [trans, setTrans]       = useState(initial.translations || {});
  const [saving, setSaving]     = useState(false);

  // Auto-generate id from category + number unless the user has hand-edited it
  // or we're editing an existing row.
  const updateAutoId = (newCat, newNum) => {
    if (isEdit || idDirty) return;
    setId(`${newCat}_unit_${newNum}`);
  };

  const setField = (k, v, setter) => {
    setter(v);
    if (k === 'cat')      updateAutoId(v, num);
    else if (k === 'num') updateAutoId(cat, v);
  };


  const submit = async (e) => {
    e.preventDefault();
    if (!id.trim() || !title.trim()) {
      return toast.error('Give the unit an ID and a title.');
    }
    // Strip empty translation rows so we don't store all-null entries.
    const cleanTrans = {};
    for (const lang of TRANS_LANGS.map((l) => l.code)) {
      const t = trans[lang] || {};
      if (t.title || t.description || t.lesson_range) {
        cleanTrans[lang] = {
          title:        t.title        || null,
          description:  t.description  || null,
          lesson_range: t.lesson_range || null,
        };
      }
    }

    setSaving(true);
    try {
      const body = {
        id:           id.trim(),
        category_id:  cat,
        title:        title.trim(),
        description:  desc.trim() || null,
        lesson_range: range.trim() || null,
        color:        color || null,
        sort_order:   parseInt(sort, 10) || 1,
        translations: cleanTrans,
      };
      if (isEdit) await req(`/api/admin/units/${initial.id}`, 'PUT', body);
      else        await req('/api/admin/units', 'POST', body);
      toast.success(isEdit ? 'Unit saved.' : 'Unit created.');
      onSaved();
    } catch (err) {
      toast.error(err.message || 'The unit could not be saved.');
    } finally {
      setSaving(false);
    }
  };


  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? initial.title : 'New unit'}
      sub={isEdit ? initial.id : `In the ${classLabel(cat).toLowerCase()} class`}
      size="lg"
      footer={
        <>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={submit} disabled={saving} className="btn-primary">
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create unit'}
          </button>
        </>
      }
    >
      <form onSubmit={submit}>
        {/* Header fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="units-category" className="label">Category</label>
            <select id="units-category"
              className="input"
              value={cat}
              onChange={(e) => setField('cat', e.target.value, setCat)}
              disabled={isEdit}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="units-unit-number" className="label">Unit number</label>
            <input id="units-unit-number"
              type="number"
              min="1"
              className="input tabular"
              value={num}
              onChange={(e) => setField('num', e.target.value, setNum)}
              disabled={isEdit}
            />
          </div>
          <div>
            <label htmlFor="units-order" className="label">Order</label>
            <input id="units-order"
              type="number"
              className="input tabular"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="units-id" className="label">ID</label>
            <input id="units-id"
              className="input font-mono text-[13px]"
              value={id}
              onChange={(e) => { setId(e.target.value); setIdDirty(true); }}
              disabled={isEdit}
              spellCheck={false}
            />
            <p className="mt-1.5 text-[12px] text-zinc-500">{isEdit ? 'An ID can’t be changed.' : 'Made from the class and unit number. It can’t be changed later.'}</p>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="units-title" className="label">Title</label>
            <input id="units-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="units-lesson-range" className="label">Lesson range</label>
            <input id="units-lesson-range" className="input" value={range} onChange={(e) => setRange(e.target.value)} placeholder="Lessons 1 – 4" />
          </div>
          <div>
            <label className="label">Colour</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={color}
                aria-label="Pick a colour"
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-12 cursor-pointer rounded-md border border-zinc-200"
              />
              <input
                className="input flex-1 font-mono text-[12px]"
                value={color}
                aria-label="Colour code"
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="units-description" className="label">Description</label>
            <textarea id="units-description"
              className="input min-h-[80px]"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="One-line summary that shows under the title in the app"
            />
          </div>
        </div>

        <div className="mt-6">
          <TranslationFields
            fields={[
              { key: 'title', label: 'Title', type: 'text' },
              { key: 'lesson_range', label: 'Lesson range', type: 'text' },
              { key: 'description', label: 'Description', type: 'text' },
            ]}
            english={{ title, lesson_range: range, description: desc }}
            value={trans}
            onChange={setTrans} />
        </div>
      </form>
    </Modal>
  );
}
