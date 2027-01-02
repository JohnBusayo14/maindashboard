// components/BookFormModal.jsx
// Create a library book: the few fields it needs to exist. Everything else
// (introduction, cover, translations, placement) is on the book's Settings tab.
import { useState } from 'react';
import Modal from './Modal.jsx';
import { SwitchRow } from './ui/Switch.jsx';
import { SHOW_IN_APP_HELP } from './ShowInAppSwitch.jsx';

export const slugify = (s) =>
  String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export default function BookFormModal({ onClose, onSaved, req, toast }) {
  const [form, setForm] = useState({
    title: '', subtitle: '', slug: '', cover_emoji: '📖',
    route_screen: 'BookReader', available: true,
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);

  const setTitle = (e) => {
    const title = e.target.value;
    setForm((f) => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }));
  };

  const submit = async (e) => {
    e?.preventDefault();
    setTried(true);
    if (!form.title.trim() || !slugify(form.slug)) return;
    setSaving(true);
    try {
      const created = await req('/api/admin/books', 'POST', {
        ...form, title: form.title.trim(), subtitle: form.subtitle.trim(), slug: slugify(form.slug),
        cover_image_url: '', accent_color: '#1A56DB', sort_order: 100, language: 'en', description: '',
      });
      toast.success(`${form.title.trim()} created.`);
      onSaved(created);
    } catch (err) { toast.error(err.message || 'The book could not be created.'); }
    finally { setSaving(false); }
  };

  const titleErr = tried && !form.title.trim() ? 'A book needs a title.' : '';
  const slugErr = tried && !slugify(form.slug) ? 'Add a slug: letters, numbers and dashes.' : '';

  return (
    <Modal open onClose={onClose} title="New book"
      sub="Add the introduction, cover and translations on the book’s Settings tab afterwards."
      footer={<>
        <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
        <button type="submit" form="new-book" disabled={saving} className="btn-primary">{saving ? 'Creating…' : 'Create book'}</button>
      </>}>
      <form id="new-book" onSubmit={submit} className="grid gap-4" noValidate>
        <div>
          <label htmlFor="nb-title" className="label">Title</label>
          <input id="nb-title" className="input" value={form.title} onChange={setTitle} placeholder="Victory Month Prayer Bulletin 2027"
            aria-invalid={!!titleErr || undefined} aria-describedby={titleErr ? 'nb-title-err' : undefined} />
          {titleErr && <p id="nb-title-err" className="mt-1.5 text-[12px] text-red-600">{titleErr}</p>}
        </div>
        <div>
          <label htmlFor="nb-sub" className="label">Theme (optional)</label>
          <input id="nb-sub" className="input" value={form.subtitle} onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))} placeholder="30 days of prayer and fasting" />
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_96px]">
          <div>
            <label htmlFor="nb-slug" className="label">Slug</label>
            <input id="nb-slug" className="input font-mono" value={form.slug} spellCheck={false}
              onChange={(e) => { setSlugTouched(true); setForm((f) => ({ ...f, slug: slugify(e.target.value) })); }}
              placeholder="victory-month-2027" aria-invalid={!!slugErr || undefined} aria-describedby="nb-slug-hint" />
            <p id="nb-slug-hint" className={`mt-1.5 text-[12px] ${slugErr ? 'text-red-600' : 'text-zinc-500'}`}>{slugErr || 'The book’s permanent address. It can’t be changed later.'}</p>
          </div>
          <div>
            <label htmlFor="nb-emoji" className="label">Emoji</label>
            <input id="nb-emoji" className="input text-center" value={form.cover_emoji} maxLength={4} onChange={(e) => setForm((f) => ({ ...f, cover_emoji: e.target.value }))} />
          </div>
        </div>
        <div>
          <label htmlFor="nb-route" className="label">Opens with</label>
          <select id="nb-route" className="input" value={form.route_screen} onChange={(e) => setForm((f) => ({ ...f, route_screen: e.target.value }))}>
            <option value="BookReader">Book reader (daily entries)</option>
            <option value="HomeScreen">Sunday School screens</option>
          </select>
        </div>
        <SwitchRow id="nb-show" label="Show in the app" on={form.available} onChange={(v) => setForm((f) => ({ ...f, available: v }))}>
          {form.available ? SHOW_IN_APP_HELP.on : SHOW_IN_APP_HELP.off}
        </SwitchRow>
      </form>
    </Modal>
  );
}
