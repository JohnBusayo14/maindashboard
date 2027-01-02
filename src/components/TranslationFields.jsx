// components/TranslationFields.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Reusable translation panel for any admin form that wants to expose Yoruba,
// Igbo, Hausa, French, Spanish, Portuguese, Chinese and Arabic versions of the
// same fields the English form already has (the list is TRANS_LANGS in
// constants.js). Arabic inputs are written right to left.
//
// Shape of the `value` prop:
//   { yo: { title: '…', prayer_points: [...] }, ig: {...}, ha: {...} }
//
// Empty / unset keys mean "no translation — fall back to English".
// The mobile app picks a language from user_profiles.lang_pref at read time
// and uses the matching block from this JSON, falling back to the English
// columns when a key is missing.
//
// Usage:
//   <TranslationFields
//     fields={[
//       { key: 'title',    label: 'Title',    type: 'text' },
//       { key: 'subtitle', label: 'Subtitle', type: 'text' },
//       { key: 'description', label: 'Description', type: 'textarea', minH: 80 },
//       { key: 'prayer_points', label: 'Prayer points', type: 'array',
//         placeholder: 'One per line…' },
//     ]}
//     value={form.translations}
//     onChange={(next) => setForm((f) => ({ ...f, translations: next }))}
//     english={form}    // for the side-by-side reference column (optional)
//   />
// ─────────────────────────────────────────────────────────────────────────────

import { useId, useState } from 'react';
import { Globe, Eye, EyeOff } from 'lucide-react';
import { TRANS_LANGS, dirOf } from '../constants.js';

export const TRANSLATION_LANGS = TRANS_LANGS;

const linesToArray = (s) =>
  String(s || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const arrayToLines = (a) =>
  Array.isArray(a) ? a.join('\n') : (a || '');

/** How many fields have a value in this language. */
function filledCount(block, fields) {
  if (!block) return 0;
  return fields.reduce((n, f) => {
    const v = block[f.key];
    if (f.type === 'array') return n + (Array.isArray(v) && v.length ? 1 : 0);
    return n + (v && String(v).trim() ? 1 : 0);
  }, 0);
}

export default function TranslationFields({
  fields,
  value = {},
  onChange,
  english,            // optional — pass the current English form so we can show "Source"
  langs = TRANSLATION_LANGS,
  defaultLang,
}) {
  const [activeLang, setActiveLang] = useState(defaultLang || langs[0]?.code);
  const [showSource, setShowSource] = useState(true);
  const uid = useId();

  const block = value?.[activeLang] || {};
  const dir = dirOf(activeLang);
  const active = langs.find((l) => l.code === activeLang);

  const setField = (key, raw) => {
    const next = { ...(value || {}) };
    const blk  = { ...(next[activeLang] || {}) };
    if (raw === '' || raw == null) delete blk[key];
    else blk[key] = raw;
    if (Object.keys(blk).length === 0) delete next[activeLang];
    else next[activeLang] = blk;
    onChange?.(next);
  };

  const setArrayField = (key, text) => {
    const arr = linesToArray(text);
    setField(key, arr.length ? arr : '');
  };

  return (
    <div className="rounded-lg border border-zinc-200 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2">
        <div className="flex items-center gap-2 px-1 text-[13px] font-medium text-zinc-700">
          <Globe className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
          Translations
        </div>
        {english && (
          <button type="button" onClick={() => setShowSource((v) => !v)} aria-pressed={showSource}
            className="btn-ghost btn-sm border-transparent bg-transparent text-zinc-500">
            {showSource ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showSource ? 'Hide English' : 'Show English'}
          </button>
        )}
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-zinc-200 px-3 py-2 scrollbar-thin" role="group" aria-label="Language">
        {langs.map((l) => {
          const n = filledCount(value?.[l.code], fields);
          const on = activeLang === l.code;
          return (
            <button key={l.code} type="button" onClick={() => setActiveLang(l.code)} aria-pressed={on} title={l.native}
              className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors ${
                on ? 'bg-raised text-ink shadow-[0_0_0_1px_rgb(var(--line))]' : 'text-zinc-500 hover:text-ink'}`}>
              {l.label}
              {n > 0 && <span className="tabular rounded-full bg-brand-50 px-1.5 text-[11px] font-medium text-brand-700" aria-label={`${n} filled`}>{n}</span>}
            </button>
          );
        })}
      </div>

      <div className="space-y-4 bg-raised px-4 py-4">
        {fields.map((f) => {
          const englishVal = english?.[f.key];
          const translated = block[f.key];
          const id = `${uid}-${activeLang}-${f.key}`;
          const label = `${f.label} in ${active?.label || activeLang}`;
          let control;
          if (f.type === 'array') {
            control = (
              <textarea id={id} dir={dir} rows={f.rows || 4} className="input min-h-[80px]"
                value={arrayToLines(translated || [])} onChange={(e) => setArrayField(f.key, e.target.value)}
                placeholder={f.placeholder || 'One per line. Leave empty to use English.'} />
            );
          } else if (f.type === 'textarea') {
            control = (
              <textarea id={id} dir={dir} rows={f.rows || 3} className="input" style={{ minHeight: f.minH || 80 }}
                value={translated || ''} onChange={(e) => setField(f.key, e.target.value)}
                placeholder={f.placeholder || 'Leave empty to use English.'} />
            );
          } else {
            control = (
              <input id={id} dir={dir} className="input" value={translated || ''} onChange={(e) => setField(f.key, e.target.value)}
                placeholder={f.placeholder || 'Leave empty to use English.'} />
            );
          }
          const src = f.type === 'array' ? arrayToLines(englishVal || []) : englishVal;
          return (
            <div key={f.key} className={`grid gap-3 ${showSource && english ? 'sm:grid-cols-2' : ''}`}>
              <div className="min-w-0">
                <label htmlFor={id} className="label">{label}</label>
                {control}
              </div>
              {showSource && english && (
                <div className="min-w-0">
                  <div className="label text-zinc-500">{f.label} in English</div>
                  <div className="min-h-[38px] whitespace-pre-wrap rounded-md border border-dashed border-zinc-200 px-3 py-2 text-[13px] text-zinc-600">
                    {String(src || '—')}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <p className="text-[12px] text-zinc-500">An empty field shows the English text in the app.</p>
      </div>
    </div>
  );
}

// Convenience: strip empty languages out of a translations object before
// sending to the server. Optional — the backend accepts whatever shape, but
// callers can use this to keep the JSONB compact.
export function compactTranslations(t) {
  const out = {};
  for (const [lang, block] of Object.entries(t || {})) {
    const blk = {};
    for (const [k, v] of Object.entries(block || {})) {
      if (Array.isArray(v)) {
        if (v.length) blk[k] = v;
      } else if (v != null && String(v).trim() !== '') {
        blk[k] = v;
      }
    }
    if (Object.keys(blk).length) out[lang] = blk;
  }
  return out;
}
