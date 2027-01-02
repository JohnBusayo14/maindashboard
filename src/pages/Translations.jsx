import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Languages, Download, Search, Check, X } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { SkeletonRows } from '../components/ui/Skeleton.jsx';
import { UI_STRING_LANGS as TRANS_LANGS, TRANS_KEYS, ALL_TRANS_KEY_NAMES, dirOf } from '../constants.js';

// The old app's interface wording, one language at a time. Each field saves
// when you leave it (Tab or Enter); an empty field shows English in the app.
export default function Translations() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [lang, setLang]       = useState('yo');
  const [data, setData]       = useState({});         // saved translations { key: value }
  const [drafts, setDrafts]   = useState({});         // unsaved buffer { key: value }
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [seeding, setSeeding] = useState(false);
  const [q, setQ]             = useState('');
  const [show, setShow]       = useState('all');      // all | empty

  const langLabel = TRANS_LANGS.find((l) => l.code === lang)?.label || lang;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await req(`/api/translations/${lang}`);
      setData(d?.translations || {});
      setDrafts({});
      setError('');
    } catch (e) {
      setData({});
      setError(e.message || 'The translations could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req, lang]);

  useEffect(() => { load(); }, [load]);

  const saved = (k) => data[k] && data[k].trim();

  const totals = useMemo(() => {
    const total  = ALL_TRANS_KEY_NAMES.length;
    const filled = ALL_TRANS_KEY_NAMES.filter(saved).length;
    const pct    = total ? Math.round((filled / total) * 100) : 0;
    return { total, filled, pct };
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredGroups = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term && show === 'all') return TRANS_KEYS;
    const out = {};
    for (const [group, items] of Object.entries(TRANS_KEYS)) {
      const matched = items.filter((kv) => {
        const [k, en] = kv.split(/:(.+)/);
        if (show === 'empty' && saved(k)) return false;
        return !term || (
          k.toLowerCase().includes(term) ||
          en?.toLowerCase().includes(term) ||
          (data[k] || '').toLowerCase().includes(term)
        );
      });
      if (matched.length) out[group] = matched;
    }
    return out;
  }, [q, show, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateDraft = (k, v) => setDrafts((d) => ({ ...d, [k]: v }));

  const persist = async (k) => {
    const draft = drafts[k];
    if (draft === undefined) return;          // never edited
    const value = draft.trim();
    if (value === (data[k] || '').trim()) {   // no-op
      setDrafts((d) => { const n = { ...d }; delete n[k]; return n; });
      return;
    }
    try {
      await req('/api/translations', 'PUT', { langCode: lang, key: k, value });
      setData((dat) => ({ ...dat, [k]: value }));
      setDrafts((d) => { const n = { ...d }; delete n[k]; return n; });
    } catch (e) {
      toast.error(`${k} could not be saved: ${e.message}`);
    }
  };

  const seed = async () => {
    setSeeding(true);
    try {
      // First: bulk import from ui_translations.js — UPSERTs real translated
      // values across all four languages (the old /seed endpoint only writes
      // English placeholders + empty rows).
      const d = await req('/api/admin/translations/import-from-source', 'POST', {});
      toast.success(d?.message || 'Strings imported from the app.');
      load();
    } catch (e) {
      // Older backend without the new endpoint → fall back to /seed.
      if (e.status === 404) {
        try {
          const d = await req('/api/admin/translations/seed', 'POST', {});
          toast.info(d?.message || 'Empty rows created for every string.');
          load();
        } catch (e2) {
          toast.error(e2.message || 'The strings could not be created.');
        }
      } else {
        toast.error(e.message || 'The import failed.');
      }
    } finally {
      setSeeding(false);
    }
  };

  const importBtn = (primary) => (
    <button type="button" onClick={seed} disabled={seeding} className={primary ? 'btn-primary btn-sm' : 'btn-ghost'}>
      <Download className="h-4 w-4" /> {seeding ? 'Importing…' : 'Import strings from the app'}
    </button>
  );
  const nothing = Object.keys(data).length === 0 && totals.pct === 0;

  return (
    <Page>
      <PageHeader title="Translations"
        description="The app’s interface wording in Yoruba, Igbo and Hausa. A field saves when you leave it; an empty field shows English."
        actions={importBtn(false)} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented label="Language" value={lang} onChange={setLang}
          options={TRANS_LANGS.map((l) => ({ value: l.code, label: l.label }))} />
      </div>

      {!loading && !error && (
        <div className="mb-4 card p-4">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink"><span className="tabular font-medium">{totals.filled}</span> of <span className="tabular">{totals.total}</span> strings in {langLabel}</span>
            <span className="tabular font-medium text-ink">{totals.pct}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100" role="progressbar"
            aria-label={`${langLabel} strings translated`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={totals.pct}>
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${totals.pct}%` }} />
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-raised">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2.5">
          <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search keys, English or translations"
              aria-label="Search keys, English or translations" className="input h-8 py-0 pl-8 pr-7 text-[13px]" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-ink"><X className="h-3.5 w-3.5" /></button>
            )}
          </div>
          <Segmented label="Show" value={show} onChange={setShow} options={[
            { value: 'all', label: 'All', count: totals.total },
            { value: 'empty', label: 'Not translated', count: totals.total - totals.filled },
          ]} />
        </div>

        {loading ? <SkeletonRows rows={8} cols={3} />
          : error ? <EmptyState tone="error" title="The translations could not be loaded" description={error}
              action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
          : nothing ? (
            <EmptyState icon={Languages} title={`No ${langLabel} strings yet`}
              description="Import the strings the app already has, then fill in the rest here." action={importBtn(true)} />
          ) : Object.keys(filteredGroups).length === 0 ? (
            <EmptyState icon={Search} title={show === 'empty' && !q ? `Every string is in ${langLabel}` : 'No strings match'}
              description={show === 'empty' && !q ? 'Nothing is left to translate.' : 'Change the search or the filter.'} compact />
          ) : (
            Object.entries(filteredGroups).map(([group, items]) => (
              <section key={group} aria-labelledby={`tr-group-${group}`}>
                <h2 id={`tr-group-${group}`} className="border-b border-zinc-200 bg-surface px-4 py-2 text-[12px] font-medium text-zinc-600">{group}</h2>
                <ul className="divide-y divide-zinc-200">
                  {items.map((kv) => {
                    const [k, en] = kv.split(/:(.+)/);
                    return (
                      <Row
                        key={k}
                        keyName={k}
                        en={en}
                        saved={data[k] || ''}
                        draft={drafts[k]}
                        lang={lang}
                        langLabel={langLabel}
                        onDraft={(v) => updateDraft(k, v)}
                        onCommit={() => persist(k)}
                      />
                    );
                  })}
                </ul>
              </section>
            ))
          )}
      </div>
    </Page>
  );
}

function Row({ keyName, en, saved, draft, lang, langLabel, onDraft, onCommit }) {
  const value     = draft !== undefined ? draft : saved;
  const dirty     = draft !== undefined && draft.trim() !== saved.trim();
  const isFilled  = saved.trim().length > 0;
  const inputRef  = useRef(null);
  const id = `tr-${keyName}`;

  return (
    <li className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-12 sm:gap-3">
      <div className="min-w-0 sm:col-span-4">
        <label htmlFor={id} className="block truncate text-[13px] text-ink">{en || keyName}</label>
        <code className="block truncate font-mono text-[12px] text-zinc-500">{keyName}</code>
      </div>
      <div className="sm:col-span-6">
        <input
          id={id}
          ref={inputRef}
          dir={dirOf?.(lang)}
          value={value}
          onChange={(e) => onDraft(e.target.value)}
          onBlur={onCommit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); inputRef.current?.blur(); }
          }}
          placeholder={en || keyName}
          aria-describedby={`${id}-state`}
          className={`input h-9 text-sm ${dirty ? 'border-amber-400' : ''}`}
        />
      </div>
      <div id={`${id}-state`} className="flex items-center text-[12px] sm:col-span-2 sm:justify-end">
        {dirty ? <span className="font-medium text-amber-700">Not saved yet</span>
          : isFilled ? <span className="inline-flex items-center gap-1 text-emerald-700"><Check className="h-3.5 w-3.5" aria-hidden="true" /> Saved</span>
            : <span className="text-zinc-500">Shows English</span>}
        <span className="sr-only"> in {langLabel}</span>
      </div>
    </li>
  );
}
