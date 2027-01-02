import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Quote } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/Modal.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import { Page } from '../components/ui/PageHeader.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { SundaySchoolHeader } from '../components/SundaySchool.jsx';

export default function BibleVerses() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [adding, setAdding]   = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await req('/api/admin/bible-verses');
      setRows(Array.isArray(data) ? data : []);
      setError('');
    } catch (e) {
      setError(e.message || 'The verses could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [req]);

  useEffect(() => { load(); }, [load]);

  const onDelete = async (v) => {
    const ok = await confirm({ title: `Remove ${v.reference}?`, message: 'The app fetches the verse again the next time a lesson needs it.', confirmLabel: 'Remove verse' });
    if (!ok) return;
    try {
      await req(`/api/admin/bible-verses/${v.id}`, 'DELETE');
      toast.success(`${v.reference} removed.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The verse could not be removed.');
    }
  };

  const columns = [
    { id: 'ref', header: 'Reference', hideable: false, sortValue: (v) => v.reference,
      cell: (v) => <span className="whitespace-nowrap font-medium text-ink">{v.reference}</span> },
    { id: 'text', header: 'Text', hideable: false, cell: (v) => <p className="line-clamp-2 max-w-2xl leading-relaxed">{v.text}</p> },
    { id: 'version', header: 'Version', hideBelow: 'sm', sortValue: (v) => v.version || 'KJV',
      cell: (v) => <span className="font-mono text-[12px] text-zinc-500">{v.version || 'KJV'}</span> },
  ];

  return (
    <Page>
      <SundaySchoolHeader title="Bible verses"
        description="Verses saved here are served straight to the app, without asking an outside Bible service."
        actions={<button type="button" onClick={() => setAdding(true)} className="btn-primary"><Plus className="h-4 w-4" /> Add verse</button>} />

      <DataTable label="Bible verses" columns={columns} rows={rows} loading={loading} error={error} onRetry={load}
        searchText={(v) => `${v.reference} ${v.text}`} searchPlaceholder="Search verses" storageKey="verses"
        initialSort={{ id: 'ref', dir: 'asc' }} pageSize={50}
        rowActions={(v) => [{ label: 'Remove', icon: Trash2, danger: true, onSelect: () => onDelete(v) }]}
        empty={{ icon: Quote, title: 'No verses saved yet', description: 'Add a verse so lessons can show it without a network lookup.',
          action: <button type="button" onClick={() => setAdding(true)} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> Add verse</button> }} />

      {adding && (
        <VerseModal
          onClose={() => setAdding(false)}
          onSaved={() => { setAdding(false); load(); }}
          req={req}
          toast={toast}
        />
      )}
    </Page>
  );
}

function VerseModal({ onClose, onSaved, req, toast }) {
  const [reference, setRef]     = useState('');
  const [text, setText]         = useState('');
  const [version, setVersion]   = useState('KJV');
  const [saving, setSaving]     = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!reference.trim() || !text.trim()) {
      return toast.error('Add the reference and the verse text.');
    }
    setSaving(true);
    try {
      await req('/api/admin/bible-verses', 'POST', {
        reference: reference.trim(),
        text:      text.trim(),
        version:   version.trim() || 'KJV',
      });
      toast.success('Verse added.');
      onSaved();
    } catch (err) {
      toast.error(err.message || 'The verse could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Add a Bible verse"
      sub="Saving a reference that is already here replaces its text."
      size="md"
      footer={
        <>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
          <button onClick={submit} disabled={saving} className="btn-primary">
            {saving ? 'Saving…' : 'Add verse'}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="bible-verses-reference" className="label">Reference</label>
          <input id="bible-verses-reference"
            className="input"
            value={reference}
            onChange={(e) => setRef(e.target.value)}
            placeholder="John 3:16"
          />
        </div>
        <div>
          <label htmlFor="bible-verses-version" className="label">Version</label>
          <input id="bible-verses-version"
            className="input"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            placeholder="KJV"
          />
        </div>
        <div>
          <label htmlFor="bible-verses-verse-text" className="label">Verse text</label>
          <textarea id="bible-verses-verse-text"
            className="input min-h-[120px]"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="For God so loved the world…"
          />
        </div>
      </form>
    </Modal>
  );
}
