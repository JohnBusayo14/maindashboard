// Book › Settings — one card per group of settings, each with its own Save.
// "Show in the app" saves straight away, like the switch in the Library.
// All cards write to PUT /api/admin/books/:id, sending only their own fields.
import { useEffect, useMemo, useState } from 'react';
import { BookMarked } from 'lucide-react';
import { useToast } from '../../components/Toast.jsx';
import SettingsCard, { Field } from '../../components/ui/SettingsCard.jsx';
import { SwitchRow } from '../../components/ui/Switch.jsx';
import CopyField from '../../components/ui/CopyField.jsx';
import TranslationFields, { compactTranslations } from '../../components/TranslationFields.jsx';
import { SHOW_IN_APP_HELP } from '../../components/ShowInAppSwitch.jsx';

const ACCENTS = ['#1A56DB', '#7C3AED', '#059669', '#DC2626', '#F59E0B', '#0F172A'];

const pick = (book) => ({
  title: book.title || '', subtitle: book.subtitle || '', description: book.description || '',
  cover_emoji: book.cover_emoji || '', cover_image_url: book.cover_image_url || '', accent_color: book.accent_color || '#1A56DB',
  route_screen: book.route_screen || 'BookReader', sort_order: String(book.sort_order ?? 100), language: book.language || 'en',
  translations: book.translations && typeof book.translations === 'object' ? book.translations : {},
});

/** One card's draft: its fields, whether they changed, and Save. */
function useCard(book, keys, req, onSaved, toast, done, toPayload = (v) => v) {
  const base = useMemo(() => pick(book), [book]);
  const [draft, setDraft] = useState(() => Object.fromEntries(keys.map((k) => [k, base[k]])));
  const [saving, setSaving] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setDraft(Object.fromEntries(keys.map((k) => [k, base[k]]))); }, [base]);
  const dirty = keys.some((k) => JSON.stringify(draft[k]) !== JSON.stringify(base[k]));
  const set = (k) => (e) => { const v = e?.target ? e.target.value : e; setDraft((d) => ({ ...d, [k]: v })); };
  const save = async () => {
    setSaving(true);
    try {
      const saved = await req(`/api/admin/books/${book.id}`, 'PUT', toPayload(draft));
      onSaved({ ...book, ...saved });
      toast.success(done);
    } catch (e) { toast.error(e.message || 'The changes could not be saved.'); }
    finally { setSaving(false); }
  };
  return { draft, set, setDraft, dirty, saving, save };
}

export default function BookSettings({ book, req, onSaved }) {
  const toast = useToast();
  const [switching, setSwitching] = useState(false);
  const shown = book.available !== false;

  const switchBook = async (available) => {
    setSwitching(true);
    try {
      const saved = await req(`/api/admin/books/${book.id}`, 'PUT', { available });
      onSaved({ ...book, ...saved, available });
      toast.success(available ? `${book.title} is shown in the app.` : `${book.title} is hidden from the app.`);
    } catch (e) { toast.error(e.message || 'The switch could not be saved.'); }
    finally { setSwitching(false); }
  };

  const details = useCard(book, ['title', 'subtitle', 'description'], req, onSaved, toast, 'Details saved.',
    (d) => ({ title: d.title.trim(), subtitle: d.subtitle.trim() || null, description: d.description.trim() || null }));
  const cover = useCard(book, ['cover_emoji', 'cover_image_url', 'accent_color'], req, onSaved, toast, 'Cover saved.',
    (d) => ({ cover_emoji: d.cover_emoji || null, cover_image_url: d.cover_image_url.trim() || null, accent_color: d.accent_color || null }));
  const trans = useCard(book, ['translations'], req, onSaved, toast, 'Translations saved.',
    (d) => ({ translations: compactTranslations(d.translations) }));
  const place = useCard(book, ['route_screen', 'sort_order', 'language'], req, onSaved, toast, 'Saved.',
    (d) => ({ route_screen: d.route_screen, sort_order: parseInt(d.sort_order, 10) || 100, language: (d.language || 'en').trim() }));

  const titleMissing = details.draft.title.trim() === '';

  return (
    <div className="space-y-6">
      <SettingsCard id="book-visible" title="Show in the app"
        description="Saved as soon as you switch it. Content stays here either way.">
        <SwitchRow id="book-show" label="Show in the app" on={shown} onChange={switchBook} busy={switching}>
          {shown ? SHOW_IN_APP_HELP.on : SHOW_IN_APP_HELP.off}
        </SwitchRow>
      </SettingsCard>

      <SettingsCard id="book-details" title="Details" description="What people read on the book’s first page in the app."
        dirty={details.dirty && !titleMissing} saving={details.saving} onSave={details.save}>
        <div className="grid max-w-2xl gap-4">
          <Field label="Title" htmlFor="b-title" error={titleMissing ? 'A book needs a title.' : undefined}>
            <input id="b-title" className="input" value={details.draft.title} onChange={details.set('title')} aria-invalid={titleMissing || undefined} />
          </Field>
          <Field label="Theme" htmlFor="b-sub" hint="A short line under the title, such as the year’s theme.">
            <input id="b-sub" className="input" value={details.draft.subtitle} onChange={details.set('subtitle')} placeholder="Season of True Revival and Great Exploits" />
          </Field>
          <Field label="Introduction" htmlFor="b-desc" hint="Shown on the book’s introduction page.">
            <textarea id="b-desc" className="input min-h-[140px]" value={details.draft.description} onChange={details.set('description')}
              placeholder="What this book is, who it is for, and how to use it." />
          </Field>
        </div>
      </SettingsCard>

      <SettingsCard id="book-cover" title="Cover" description="How the book looks on the app’s Library shelf."
        dirty={cover.dirty} saving={cover.saving} onSave={cover.save}>
        <div className="flex flex-col gap-6 sm:flex-row">
          <CoverPreview title={details.draft.title || book.title} emoji={cover.draft.cover_emoji} image={cover.draft.cover_image_url} accent={cover.draft.accent_color} />
          <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
            <Field label="Cover emoji" htmlFor="b-emoji" hint="Used when there is no cover image.">
              <input id="b-emoji" className="input" value={cover.draft.cover_emoji} onChange={cover.set('cover_emoji')} maxLength={4} placeholder="📖" />
            </Field>
            <Field label="Cover image URL" htmlFor="b-img" hint="A square image on https.">
              <input id="b-img" className="input" type="url" value={cover.draft.cover_image_url} onChange={cover.set('cover_image_url')} placeholder="https://…/cover.png" spellCheck={false} />
            </Field>
            <div className="sm:col-span-2">
              <span className="label" id="b-accent-label">Accent colour</span>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby="b-accent-label">
                <input type="color" value={cover.draft.accent_color} onChange={cover.set('accent_color')} aria-label="Pick a colour"
                  className="h-9 w-11 cursor-pointer rounded-md border border-zinc-200 bg-raised p-1" />
                <input className="input w-32 font-mono" value={cover.draft.accent_color} onChange={cover.set('accent_color')} aria-label="Colour code" spellCheck={false} />
                <div className="flex items-center gap-1.5">
                  {ACCENTS.map((c) => (
                    <button key={c} type="button" onClick={() => cover.setDraft((d) => ({ ...d, accent_color: c }))}
                      aria-label={`Use ${c}`} aria-pressed={cover.draft.accent_color.toLowerCase() === c.toLowerCase()}
                      className="h-7 w-7 rounded-full border border-zinc-200 aria-pressed:ring-2 aria-pressed:ring-brand-500 aria-pressed:ring-offset-2 aria-pressed:ring-offset-raised"
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard id="book-translations" title="Translations"
        description="The title, theme and introduction in other languages. Left empty, the app shows English."
        dirty={trans.dirty} saving={trans.saving} onSave={trans.save}>
        <TranslationFields
          fields={[
            { key: 'title', label: 'Title', type: 'text' },
            { key: 'subtitle', label: 'Theme', type: 'text' },
            { key: 'description', label: 'Introduction', type: 'textarea', minH: 80 },
          ]}
          english={details.draft}
          value={trans.draft.translations}
          onChange={(next) => trans.setDraft({ translations: next })} />
      </SettingsCard>

      <SettingsCard id="book-placement" title="Placement" description="Where the book sits in the app and which screen opens it."
        dirty={place.dirty} saving={place.saving} onSave={place.save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Opens with" htmlFor="b-route">
            <select id="b-route" className="input" value={place.draft.route_screen} onChange={place.set('route_screen')}>
              <option value="BookReader">Book reader (daily entries)</option>
              <option value="HomeScreen">Sunday School screens</option>
            </select>
          </Field>
          <Field label="Order in the Library" htmlFor="b-order" hint="Lower numbers come first.">
            <input id="b-order" type="number" inputMode="numeric" className="input" value={place.draft.sort_order} onChange={place.set('sort_order')} />
          </Field>
          <Field label="Language" htmlFor="b-lang" hint="The book’s own language code, usually en.">
            <input id="b-lang" className="input font-mono" value={place.draft.language} onChange={place.set('language')} maxLength={10} spellCheck={false} />
          </Field>
          <div>
            <span className="label">Slug</span>
            <CopyField value={book.slug} label="Slug" />
            <p className="mt-1.5 text-[12px] text-zinc-500">The book’s permanent address in the app. It can’t be changed.</p>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}

function CoverPreview({ title, emoji, image, accent }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [image]);
  return (
    <figure className="w-full shrink-0 sm:w-40">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-zinc-200" style={{ backgroundColor: accent || '#1A56DB' }}>
        {image && !broken
          ? <img src={image} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
          : <span className="text-5xl" aria-hidden="true">{emoji || <BookMarked className="h-10 w-10 text-white" />}</span>}
      </div>
      <figcaption className="mt-2 truncate text-[13px] font-medium text-ink">{title}</figcaption>
      {image && broken && <p className="text-[12px] text-red-600">The image didn’t load. Check the URL.</p>}
    </figure>
  );
}
