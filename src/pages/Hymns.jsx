import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Music2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Sheet from '../components/ui/Sheet.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import { SkeletonLines } from '../components/ui/Skeleton.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { LANGS, dirOf } from '../constants.js';

const langLabel = (code) => LANGS.find((l) => l.code === code)?.label || code.toUpperCase();

export default function Hymns() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [editing, setEditing] = useState(null);   // null | {} (new) | full hymn (edit)

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await req('/api/admin/hymns');
      setRows(Array.isArray(data) ? data : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The hymns could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req]);

  useEffect(() => { load(); }, [load]);

  const onDelete = async (h) => {
    const ok = await confirm({
      title: `Delete MHB ${h.number}, “${h.title}”?`,
      message: 'The hymn and every translation of it leave the app.',
      confirmLabel: 'Delete hymn', irreversible: true,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/hymns/${h.number}`, 'DELETE');
      toast.success(`MHB ${h.number} deleted.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The hymn could not be deleted.');
    }
  };

  const openEdit = async (h) => {
    try {
      const full = await req(`/api/hymns/${h.number}`);
      setEditing(full);
    } catch (e) {
      toast.error(e.message || 'The hymn could not be opened.');
    }
  };

  const newHymn = () => setEditing({});

  const columns = [
    { id: 'number', header: 'MHB', sortValue: (h) => Number(h.number), className: 'w-20',
      cell: (h) => <span className="tabular font-medium text-ink">{h.number}</span> },
    { id: 'title', header: 'Title', hideable: false, sortValue: (h) => h.title || '',
      cell: (h) => <span className="font-medium text-ink">{h.title}</span> },
    { id: 'author', header: 'Author', hideBelow: 'md', sortValue: (h) => h.author || '',
      cell: (h) => h.author || <span className="text-zinc-400">—</span> },
    { id: 'verses', header: 'Verses', align: 'right', hideBelow: 'sm', sortValue: (h) => h.verse_count ?? 0,
      cell: (h) => h.verse_count ?? '—' },
    { id: 'chorus', header: 'Chorus', hideBelow: 'lg', sortValue: (h) => (h.has_chorus ? 1 : 0),
      cell: (h) => (h.has_chorus ? 'Yes' : <span className="text-zinc-400">No</span>) },
    { id: 'langs', header: 'Other languages', hideBelow: 'lg',
      sortValue: (h) => h.langs?.length || 0,
      cell: (h) => (h.langs?.length
        ? <span className="text-zinc-600">{h.langs.map(langLabel).join(', ')}</span>
        : <span className="text-zinc-400">English only</span>) },
  ];

  return (
    <Page>
      <PageHeader title="Hymns"
        description="The Methodist Hymn Book. Lessons refer to hymns by their MHB number."
        actions={<button type="button" onClick={newHymn} className="btn-primary"><Plus className="h-4 w-4" /> New hymn</button>} />

      <DataTable label="Hymns" columns={columns} rows={rows} loading={loading} error={error} onRetry={load}
        rowKey={(h) => h.id || h.number}
        searchText={(h) => `${h.number} ${h.title || ''} ${h.author || ''}`} searchPlaceholder="Search by number, title or author"
        storageKey="hymns" initialSort={{ id: 'number', dir: 'asc' }} pageSize={50}
        onRowClick={openEdit}
        rowActions={(h) => [
          { label: 'Edit', icon: Pencil, onSelect: () => openEdit(h) },
          { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(h) },
        ]}
        empty={{ icon: Music2, title: 'No hymns yet',
          description: 'Add a hymn with its MHB number so lessons can link to it.',
          action: <button type="button" onClick={newHymn} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New hymn</button> }} />

      {editing && (
        <HymnSheet
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
          onChanged={load}
          req={req}
          toast={toast}
        />
      )}
    </Page>
  );
}

// One sheet for a hymn. English is the hymn itself; each other language is a
// version of it, saved on its own. Switching language keeps the sheet open.
function HymnSheet({ initial, onClose, onSaved, onChanged, req, toast }) {
  const isEdit = !!initial.number;
  const [tab, setTab]   = useState('en');
  const [busy, setBusy] = useState(false);
  const [trExists, setTrExists] = useState(false);

  const langOptions = LANGS.map((l) => ({ value: l.code, label: l.label }));

  return (
    <Sheet
      open
      onClose={onClose}
      title={isEdit ? `MHB ${initial.number}: ${initial.title}` : 'New hymn'}
      sub={tab === 'en'
        ? 'Verses are saved in the order shown.'
        : trExists
          ? `Readers who choose ${langLabel(tab)} see this version.`
          : `No ${langLabel(tab)} version yet. Readers see English until one is saved.`}
      size="xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost">{tab === 'en' ? 'Cancel' : 'Close'}</button>
          <button type="submit" form={tab === 'en' ? 'hymn-form-en' : 'hymn-form-tr'} disabled={busy} className="btn-primary">
            {busy ? 'Saving…' : tab === 'en' ? (isEdit ? 'Save hymn' : 'Create hymn') : `Save ${langLabel(tab)}`}
          </button>
        </>
      }
    >
      {isEdit && (
        <div className="mb-5">
          <Segmented label="Language" value={tab} onChange={setTab} options={langOptions} />
        </div>
      )}
      {tab === 'en'
        ? <EnglishForm initial={initial} isEdit={isEdit} onSaved={onSaved} setBusy={setBusy} req={req} toast={toast} />
        : <TranslationForm key={tab} lang={tab} english={initial} setBusy={setBusy} onExists={setTrExists}
            onDeleted={() => { onChanged(); setTab('en'); }} req={req} toast={toast} />}
    </Sheet>
  );
}

function EnglishForm({ initial, isEdit, onSaved, setBusy, req, toast }) {
  const [number, setNumber] = useState(initial.number || '');
  const [title, setTitle]   = useState(initial.title || '');
  const [author, setAuthor] = useState(initial.author || '');
  const [chorus, setChorus] = useState(initial.chorus || '');
  const [verses, setVerses] = useState(initial.verses?.length ? initial.verses : ['']);

  const submit = async (e) => {
    e.preventDefault();
    const num = parseInt(number, 10);
    if (!num || num < 1) return toast.error('Give the hymn its MHB number: a whole number from 1.');
    if (!title.trim())   return toast.error('Give the hymn a title.');
    const cleanVerses = verses.map((v) => v.trim()).filter(Boolean);
    if (!cleanVerses.length) return toast.error('Add at least one verse.');

    setBusy(true);
    try {
      await req('/api/admin/hymns', 'POST', {
        number: num,
        title: title.trim(),
        author: author.trim() || null,
        chorus: chorus.trim() || null,
        verses: cleanVerses,
      });
      toast.success(isEdit ? `MHB ${num} saved.` : `MHB ${num} created.`);
      onSaved();
    } catch (err) {
      toast.error(err.message || 'The hymn could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form id="hymn-form-en" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="hymn-number" className="label">MHB number</label>
        <input id="hymn-number" type="number" min="1" inputMode="numeric" className="input tabular"
          value={number} onChange={(e) => setNumber(e.target.value)} disabled={isEdit} />
        {isEdit && <p className="mt-1 text-[12px] text-zinc-500">A saved hymn keeps its number.</p>}
      </div>
      <div>
        <label htmlFor="hymn-author" className="label">Author</label>
        <input id="hymn-author" className="input" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Charles Wesley" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="hymn-title" className="label">Title</label>
        <input id="hymn-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="hymn-chorus" className="label">Chorus <span className="font-normal text-zinc-500">(optional)</span></label>
        <textarea id="hymn-chorus" className="input min-h-[70px]" value={chorus} onChange={(e) => setChorus(e.target.value)}
          placeholder="Sung after every verse" />
      </div>
      <VerseList className="sm:col-span-2" verses={verses} setVerses={setVerses} idPrefix="hymn-verse" />
    </form>
  );
}

// A language version of one hymn. "Hymnal" marks the sung text from a printed
// hymnal (name it in Source); "Translation" is meaning-only and the app labels
// it so. The English is shown under each field for reference.
function TranslationForm({ lang, english, setBusy, onExists, onDeleted, req, toast }) {
  const confirm = useConfirm();
  const num = english.number;
  const name = langLabel(lang);
  const dir = dirOf(lang);
  const enVerses = english.verses || [];
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [exists, setExists]       = useState(false);
  const [title, setTitle]         = useState('');
  const [chorus, setChorus]       = useState('');
  const [verses, setVerses]       = useState(enVerses.length ? enVerses.map(() => '') : ['']);
  const [source, setSource]       = useState('translation');
  const [sourceRef, setSourceRef] = useState('');

  useEffect(() => { onExists(exists); }, [exists, onExists]);

  useEffect(() => {
    let cancelled = false;
    req(`/api/admin/hymns/${num}/translations`)
      .then((rows) => {
        if (cancelled) return;
        const t = (Array.isArray(rows) ? rows : []).find((r) => r.lang === lang);
        if (!t) return;
        setExists(true);
        setTitle(t.title || '');
        setChorus(t.chorus || '');
        if (t.verses?.length) setVerses(t.verses);
        setSource(t.source || 'translation');
        setSourceRef(t.source_ref || '');
      })
      .catch((e) => { if (!cancelled) setError(e.message || `The ${name} version could not be loaded.`); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [num, lang, name, req]);

  const save = async (e) => {
    e.preventDefault();
    if (!title.trim()) return toast.error(`Give the ${name} version a title.`);
    const cleanVerses = verses.map((v) => v.trim()).filter(Boolean);
    if (!cleanVerses.length) return toast.error('Add at least one verse.');
    setBusy(true);
    try {
      await req(`/api/admin/hymns/${num}/translations/${lang}`, 'PUT', {
        title: title.trim(),
        chorus: chorus.trim() || null,
        verses: cleanVerses,
        source,
        source_ref: sourceRef.trim() || null,
      });
      setExists(true);
      toast.success(`MHB ${num} in ${name} saved.`);
    } catch (err) {
      toast.error(err.message || `The ${name} version could not be saved.`);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Delete the ${name} version of MHB ${num}?`,
      message: `Readers who choose ${name} see the English hymn instead.`,
      confirmLabel: `Delete ${name} version`,
    });
    if (!ok) return;
    try {
      await req(`/api/admin/hymns/${num}/translations/${lang}`, 'DELETE');
      toast.success(`${name} version deleted.`);
      onDeleted();
    } catch (err) {
      toast.error(err.message || `The ${name} version could not be deleted.`);
    }
  };

  const enText = (v) => (typeof v === 'string' ? v : v?.text || '');
  const reference = (text) =>
    text ? <p className="mt-1 whitespace-pre-line text-[12px] text-zinc-500"><span className="sr-only">English: </span>{text}</p> : null;

  if (loading) return <SkeletonLines lines={6} />;
  if (error) return <p role="alert" className="text-[13px] text-red-600">{error}</p>;

  return (
    <form id="hymn-form-tr" onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="hymn-tr-kind" className="label">Kind</label>
        <select id="hymn-tr-kind" className="input" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="translation">Translation, for reading</option>
          <option value="hymnal">Hymnal, the sung version</option>
        </select>
      </div>
      <div>
        <label htmlFor="hymn-tr-source" className="label">
          Source {source !== 'hymnal' && <span className="font-normal text-zinc-500">(optional)</span>}
        </label>
        <input id="hymn-tr-source" className="input" value={sourceRef} onChange={(e) => setSourceRef(e.target.value)}
          placeholder="Ìwé Orin Mímọ́ No. 45" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="hymn-tr-title" className="label">Title in {name}</label>
        <input id="hymn-tr-title" dir={dir} className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        {reference(english.title)}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="hymn-tr-chorus" className="label">Chorus in {name} <span className="font-normal text-zinc-500">(optional)</span></label>
        <textarea id="hymn-tr-chorus" dir={dir} className="input min-h-[70px]" value={chorus} onChange={(e) => setChorus(e.target.value)} />
        {reference(english.chorus)}
      </div>
      <VerseList className="sm:col-span-2" verses={verses} setVerses={setVerses} idPrefix="hymn-tr-verse" dir={dir}
        reference={(i) => reference(enText(enVerses[i]))} />
      {exists && (
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 pt-4 sm:col-span-2">
          <p className="text-[13px] text-zinc-500">Remove this version and show English to {name} readers.</p>
          <button type="button" onClick={remove} className="btn-ghost btn-sm text-red-600">
            <Trash2 className="h-3.5 w-3.5" /> Delete {name} version
          </button>
        </div>
      )}
    </form>
  );
}

function VerseList({ verses, setVerses, idPrefix, dir, reference, className = '' }) {
  const update = (i, v) => setVerses((p) => p.map((x, idx) => (idx === i ? v : x)));
  return (
    <fieldset className={className}>
      <div className="mb-2 flex items-center justify-between">
        <legend className="label !mb-0">Verses</legend>
        <button type="button" onClick={() => setVerses((p) => [...p, ''])} className="btn-ghost btn-sm">
          <Plus className="h-3.5 w-3.5" /> Add verse
        </button>
      </div>
      <div className="flex flex-col gap-3">
        {verses.map((v, i) => (
          <div key={i} className="flex items-start gap-2">
            <label htmlFor={`${idPrefix}-${i}`} className="mt-2.5 w-14 shrink-0 text-right text-[12px] text-zinc-500 tabular">
              Verse {i + 1}
            </label>
            <div className="min-w-0 flex-1">
              <textarea id={`${idPrefix}-${i}`} dir={dir} className="input min-h-[80px]" value={v}
                onChange={(e) => update(i, e.target.value)} />
              {reference?.(i)}
            </div>
            {verses.length > 1 && (
              <button type="button" onClick={() => setVerses((p) => p.filter((_, idx) => idx !== i))}
                aria-label={`Remove verse ${i + 1}`}
                className="mt-1 rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </fieldset>
  );
}
