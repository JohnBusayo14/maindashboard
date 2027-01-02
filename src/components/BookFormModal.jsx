// components/BookFormModal.jsx
// Create a library book, or edit one's details (title, cover, route,
// translations) and switch it on or off in the app. Opened from the sidebar: "New book" and each
// book's "Book settings".

import { useState } from 'react';
import Modal from './Modal.jsx';
import TranslationFields, { compactTranslations } from './TranslationFields.jsx';
import ShowInAppSwitch, { SHOW_IN_APP_HELP } from './ShowInAppSwitch.jsx';

export const slugify = (s) =>
  String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export default function BookFormModal({ initial, onClose, onSaved, req, toast }) {
  const isEdit = !!initial;
  const [form, setForm] = useState({
    slug:            initial?.slug || '',
    title:           initial?.title || '',
    subtitle:        initial?.subtitle || '',
    description:     initial?.description || '',
    cover_image_url: initial?.cover_image_url || '',
    cover_emoji:     initial?.cover_emoji || '📖',
    accent_color:    initial?.accent_color || '#1A56DB',
    route_screen:    initial?.route_screen || 'BookReader',
    available:       initial?.available !== false,
    sort_order:      Number.isFinite(initial?.sort_order) ? initial.sort_order : 100,
    language:        initial?.language || 'en',
    translations:    initial?.translations && typeof initial.translations === 'object'
                       ? initial.translations
                       : {},
  });
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => {
    const v = e?.target?.type === 'checkbox' ? e.target.checked : (e?.target?.value ?? e);
    setForm((f) => ({ ...f, [k]: v }));
  };

  // Auto-derive slug from title on the first character if slug is still empty.
  const setTitle = (e) => {
    const title = e.target.value;
    setForm((f) => ({ ...f, title, slug: f.slug || slugify(title) }));
  };

  const submit = async () => {
    if (!form.title.trim())          return toast.error('Title is required.');
    if (!form.slug.trim() && !isEdit) return toast.error('Slug is required.');
    setSaving(true);
    try {
      const payload = { ...form, translations: compactTranslations(form.translations) };
      if (isEdit) {
        const { slug, ...patch } = payload;    // slug is immutable post-create
        await req(`/api/admin/books/${initial.id}`, 'PUT', patch);
        toast.success('Book updated.');
      } else {
        await req('/api/admin/books', 'POST', { ...payload, slug: slugify(payload.slug) });
        toast.success('Book created.');
      }
      onSaved();
    } catch (e) { toast.error(e.message || 'Save failed.'); }
    finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose}
      title={isEdit ? `Edit ${initial.title}` : 'Create book'}
      sub={isEdit ? 'Update metadata. Slug cannot be changed.' : 'A new book row. Add entries afterwards.'}
      size="lg"
      footer={
        <>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={submit} disabled={saving} className="btn-primary">
            {saving ? (isEdit ? 'Updating…' : 'Creating…') : (isEdit ? 'Save changes' : 'Create book')}
          </button>
        </>
      }>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className={'sm:col-span-2 flex items-center justify-between gap-4 rounded-lg px-4 py-3 ring-1 ' +
          (form.available ? 'bg-brand-50 ring-brand-100' : 'bg-zinc-50 ring-zinc-200')}>
          <div>
            <label htmlFor="book-show-in-app" className="text-sm font-semibold text-ink">
              Show in the app · <span className={form.available ? 'text-brand-700' : 'text-zinc-500'}>{form.available ? 'On' : 'Off'}</span>
            </label>
            <p className="mt-0.5 text-xs text-zinc-600">{form.available ? SHOW_IN_APP_HELP.on : SHOW_IN_APP_HELP.off}</p>
          </div>
          <ShowInAppSwitch id="book-show-in-app" on={form.available} onChange={(v) => setForm((f) => ({ ...f, available: v }))} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Title *</label>
          <input className="input" value={form.title} onChange={setTitle} placeholder="Victory Month Prayer Bulletin 2026" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Subtitle</label>
          <input className="input" value={form.subtitle} onChange={set('subtitle')} placeholder="30-day prayer & fasting" />
        </div>
        <div>
          <label className="label">Slug *</label>
          <input
            className="input font-mono"
            value={form.slug}
            disabled={isEdit}
            onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
            placeholder="victory-month-2026"
          />
          {isEdit && <p className="mt-1 text-[11px] text-zinc-500">Slug is permanent after creation.</p>}
        </div>
        <div>
          <label className="label">Route screen</label>
          <select className="input" value={form.route_screen} onChange={set('route_screen')}>
            <option value="BookReader">BookReader (daily entries)</option>
            <option value="HomeScreen">HomeScreen (Sunday School flow)</option>
          </select>
        </div>
        <div>
          <label className="label">Cover emoji</label>
          <input className="input" value={form.cover_emoji} onChange={set('cover_emoji')} placeholder="📖" maxLength={4} />
        </div>
        <div>
          <label className="label">Accent color</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.accent_color} onChange={set('accent_color')} className="h-10 w-12 cursor-pointer rounded ring-1 ring-zinc-200" />
            <input className="input" value={form.accent_color} onChange={set('accent_color')} placeholder="#1A56DB" />
          </div>
        </div>
        <div className="sm:col-span-2">
          <label className="label">Cover image URL</label>
          <input className="input" value={form.cover_image_url} onChange={set('cover_image_url')} placeholder="https://… (optional)" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Description</label>
          <textarea className="input min-h-[80px]" value={form.description} onChange={set('description')} placeholder="What's inside this book?" />
        </div>
        <div>
          <label className="label">Sort order</label>
          <input type="number" className="input" value={form.sort_order} onChange={set('sort_order')} />
        </div>
        <div>
          <label className="label">Language</label>
          <input className="input" value={form.language} onChange={set('language')} placeholder="en" />
        </div>
        <div className="sm:col-span-2">
          <TranslationFields
            fields={[
              { key: 'title',       label: 'Title',       type: 'text' },
              { key: 'subtitle',    label: 'Subtitle',    type: 'text' },
              { key: 'description', label: 'Description', type: 'textarea', minH: 80 },
            ]}
            english={form}
            value={form.translations}
            onChange={(next) => setForm((f) => ({ ...f, translations: next }))}
          />
        </div>
      </div>
    </Modal>
  );
}
