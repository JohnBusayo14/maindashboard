// pages/Banners.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Money › Ad banners. The app shows one banner at a time: the newest one that
// is on and within its dates (GET /api/banners/active). Turning a banner on
// from this page (PUT) turns every other banner off.
// Backend: routes/quarterInfo.js (/api/admin/banners*). The admin list doesn't
// include link_url, so the link is only known for the banner the app shows;
// a PUT always replaces every field.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ImageOff, Megaphone, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import Sheet from '../components/ui/Sheet.jsx';
import Switch, { SwitchRow } from '../components/ui/Switch.jsx';
import Menu, { MenuItem, MenuSeparator } from '../components/ui/Menu.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { fmtDateTime } from '../components/ui/format.js';

const MAX_UPLOAD = 1.5 * 1024 * 1024;
const srcOf = (b) => b.image_url || (b.image_base64 ? `data:image/jpeg;base64,${b.image_base64}` : null);

// Where a banner stands right now.
function stateOf(b, now = Date.now()) {
  if (!b.is_active) return 'off';
  if (b.scheduled_at && new Date(b.scheduled_at).getTime() > now) return 'scheduled';
  if (b.expires_at && new Date(b.expires_at).getTime() <= now) return 'ended';
  return 'live';
}

export default function Banners() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [editing, setEditing] = useState(null);      // {} = new, a banner = edit
  const [busyId, setBusyId]   = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [list, active] = await Promise.all([
        req('/api/admin/banners'),
        req('/api/banners/active').catch(() => null),
      ]);
      const shown = active?.banner;
      setRows((Array.isArray(list) ? list : []).map((b) => (shown && b.id === shown.id ? { ...b, link_url: shown.link_url || null } : b)));
    } catch (e) {
      setError(e.message || 'Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  // The one the app shows: the newest live banner (the list is newest first).
  const showingId = rows.find((b) => stateOf(b) === 'live')?.id;

  const toggle = async (b, on) => {
    setBusyId(b.id);
    try {
      await req(`/api/admin/banners/${b.id}`, 'PUT', { ...b, is_active: on });
      toast.success(on ? `${b.title || 'Banner'} turned on. Other banners were turned off.` : `${b.title || 'Banner'} turned off.`);
      load();
    } catch (e) {
      toast.error(e.message || 'The banner could not be changed. Try again.');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (b) => {
    if (!(await confirm({
      title: `Delete ${b.title ? `“${b.title}”` : 'this banner'}?`,
      message: b.id === showingId ? 'The app stops showing it straight away.' : 'It won’t be shown in the app again.',
      confirmLabel: 'Delete banner', irreversible: true,
    }))) return;
    try {
      await req(`/api/admin/banners/${b.id}`, 'DELETE');
      toast.success('Banner deleted.');
      load();
    } catch (e) {
      toast.error(e.message || 'The banner could not be deleted. Try again.');
    }
  };

  const newButton = (
    <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New banner</button>
  );

  return (
    <Page>
      <PageHeader title="Ad banners"
        description="The app shows one banner at a time: the newest one that is on and within its dates."
        actions={newButton} />

      {error ? (
        <EmptyState tone="error" title="Banners could not be loaded" description={error}
          action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
      ) : loading && !rows.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading banners">
          {[0, 1, 2].map((i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-lg border border-zinc-200 bg-surface" />)}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Megaphone} title="No banners yet" description="Add a banner image and it shows on the app’s home and library screens."
          action={<button type="button" onClick={() => setEditing({})} className="btn-primary btn-sm"><Plus className="h-4 w-4" /> New banner</button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Banners">
          {rows.map((b) => (
            <BannerCard key={b.id} b={b} showing={b.id === showingId} busy={busyId === b.id}
              onEdit={() => setEditing(b)} onToggle={(on) => toggle(b, on)} onDelete={() => remove(b)} />
          ))}
        </ul>
      )}

      {editing && (
        <BannerSheet initial={editing} req={req} toast={toast}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </Page>
  );
}

function BannerCard({ b, showing, busy, onEdit, onToggle, onDelete }) {
  const src = srcOf(b);
  const state = stateOf(b);
  const name = b.title || 'Untitled banner';
  const badge = {
    live: showing ? <StatusBadge tone="success">Showing in the app</StatusBadge> : <StatusBadge tone="warning">A newer banner shows instead</StatusBadge>,
    scheduled: <StatusBadge tone="info">Scheduled</StatusBadge>,
    ended: <StatusBadge tone="neutral">Ended</StatusBadge>,
    off: <StatusBadge tone="neutral">Off</StatusBadge>,
  }[state];
  const sw = `banner-on-${b.id}`;

  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-zinc-200 bg-raised">
      <button type="button" onClick={onEdit} className="block aspect-[16/9] w-full bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
        aria-label={`Edit ${name}`}>
        {src
          ? <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
          : <span className="flex h-full w-full items-center justify-center text-zinc-400"><ImageOff className="h-8 w-8" aria-hidden="true" /></span>}
      </button>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 truncate text-[15px] font-semibold text-ink" title={name}>{name}</h2>
          <Menu label={`Actions for ${name}`} width="w-44" trigger={(p) => (
            <button {...p} className="btn-icon -mr-1.5 -mt-1" aria-label={`Actions for ${name}`}><MoreHorizontal className="h-4 w-4" /></button>
          )}>
            <MenuItem icon={Pencil} onSelect={onEdit}>Edit</MenuItem>
            <MenuSeparator />
            <MenuItem icon={Trash2} danger onSelect={onDelete}>Delete</MenuItem>
          </Menu>
        </div>
        <div>{badge}</div>
        <dl className="space-y-0.5 text-[12px] text-zinc-500">
          {b.link_url && <div className="truncate"><dt className="inline">Opens </dt><dd className="inline text-zinc-700">{b.link_url}</dd></div>}
          <div><dt className="inline">Starts </dt><dd className="inline">{b.scheduled_at ? fmtDateTime(b.scheduled_at) : 'as soon as it’s on'}</dd></div>
          <div><dt className="inline">Ends </dt><dd className="inline">{b.expires_at ? fmtDateTime(b.expires_at) : 'when you turn it off'}</dd></div>
        </dl>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-zinc-200 pt-3">
          <label htmlFor={sw} className="text-[13px] font-medium text-zinc-700">Turned on</label>
          <Switch id={sw} on={!!b.is_active} busy={busy} onChange={onToggle} />
        </div>
      </div>
    </li>
  );
}

function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function BannerSheet({ initial, req, toast, onClose, onSaved }) {
  const confirm = useConfirm();
  const isEdit = !!initial.id;
  // The admin list leaves link_url out; it's only known for the banner the app shows.
  const linkUnknown = isEdit && !('link_url' in initial);
  const start = useMemo(() => ({
    title: initial.title || '',
    imageUrl: initial.image_url || '',
    imageB64: initial.image_url ? '' : (initial.image_base64 || ''),
    linkUrl: initial.link_url || '',
    scheduled: toLocalInput(initial.scheduled_at),
    expires: toLocalInput(initial.expires_at),
    isActive: isEdit ? !!initial.is_active : true,
  }), [initial, isEdit]);
  const [f, setF] = useState(start);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(start);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const preview = f.imageUrl.trim() || (f.imageB64 ? `data:image/jpeg;base64,${f.imageB64}` : '');

  const close = async () => {
    if (dirty && !(await confirm({ title: 'Discard your changes?', message: 'The banner changes you made aren’t saved.', confirmLabel: 'Discard', cancelLabel: 'Keep editing' }))) return;
    onClose();
  };

  const onFile = (file) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD) {
      setErrors((e) => ({ ...e, image: 'That image is over 1.5 MB. Use a smaller file, or paste an image link instead.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result || '');
      setF((s) => ({ ...s, imageB64: data.includes(',') ? data.split(',')[1] : data, imageUrl: '' }));
      setErrors((e) => ({ ...e, image: undefined }));
    };
    reader.readAsDataURL(file);
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!f.imageUrl.trim() && !f.imageB64) errs.image = 'Add an image: paste a link or upload a file.';
    if (f.scheduled && f.expires && new Date(f.expires) <= new Date(f.scheduled)) errs.expires = 'The end has to be after the start.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const body = {
        title:        f.title.trim() || null,
        image_url:    f.imageUrl.trim() || null,
        image_base64: f.imageUrl.trim() ? null : f.imageB64 || null,
        link_url:     f.linkUrl.trim() || null,
        scheduled_at: f.scheduled ? new Date(f.scheduled).toISOString() : null,
        expires_at:   f.expires ? new Date(f.expires).toISOString() : null,
        is_active:    f.isActive,
      };
      if (isEdit) await req(`/api/admin/banners/${initial.id}`, 'PUT', body);
      else        await req('/api/admin/banners', 'POST', body);
      toast.success(isEdit ? 'Banner saved.' : 'Banner added.');
      onSaved();
    } catch (err) {
      toast.error(err.message || 'The banner could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const err = (k) => errors[k] && <p id={`bn-${k}-err`} className="mt-1.5 text-[12px] text-red-700">{errors[k]}</p>;

  return (
    <Sheet open onClose={close} size="lg" title={isEdit ? 'Edit banner' : 'New banner'}
      sub="A wide image, about 16:9, shown on the app’s home and library screens."
      footer={(
        <>
          <button type="button" onClick={close} className="btn-ghost">Cancel</button>
          <button type="submit" form="banner-form" disabled={saving || (isEdit && !dirty)} className="btn-primary">
            {saving ? 'Saving…' : isEdit ? 'Save banner' : 'Add banner'}
          </button>
        </>
      )}>
      <form id="banner-form" onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label htmlFor="bn-title" className="label">Title (optional)</label>
          <input id="bn-title" className="input" value={f.title} onChange={set('title')} data-autofocus
            placeholder="For example: Easter Sunday School offer" aria-describedby="bn-title-hint" />
          <p id="bn-title-hint" className="mt-1.5 text-[12px] text-zinc-500">For you to tell banners apart here.</p>
        </div>

        <fieldset className="space-y-3" aria-describedby={errors.image ? 'bn-image-err' : undefined}>
          <legend className="label">Image</legend>
          <div className="overflow-hidden rounded-md border border-zinc-200 bg-zinc-100">
            {preview
              ? <img src={preview} alt="Banner preview" className="aspect-[16/9] w-full object-cover" />
              : <div className="flex h-24 w-full items-center justify-center text-[13px] text-zinc-500">No image yet</div>}
          </div>
          <div>
            <label htmlFor="bn-url" className="text-[13px] text-zinc-600">Image link</label>
            <input id="bn-url" className="input mt-1" type="url" value={f.imageUrl} placeholder="https://…" spellCheck={false}
              onChange={(e) => { setF((s) => ({ ...s, imageUrl: e.target.value, imageB64: e.target.value ? '' : s.imageB64 })); }} />
          </div>
          <div>
            <label htmlFor="bn-file" className="text-[13px] text-zinc-600">Or upload a file (up to 1.5 MB)</label>
            <input id="bn-file" type="file" accept="image/*" onChange={(e) => onFile(e.target.files?.[0])}
              className="mt-1 block w-full cursor-pointer rounded-md border border-zinc-200 bg-surface px-3 py-2 text-[13px] text-zinc-600 file:mr-3 file:rounded file:border-0 file:bg-zinc-200 file:px-2.5 file:py-1 file:text-[13px] file:font-medium file:text-ink hover:file:bg-zinc-300" />
          </div>
          {err('image')}
        </fieldset>

        <div>
          <label htmlFor="bn-link" className="label">Opens when tapped (optional)</label>
          <input id="bn-link" className="input" type="url" value={f.linkUrl} onChange={set('linkUrl')} placeholder="https://…" spellCheck={false}
            aria-describedby={linkUnknown ? 'bn-link-hint' : undefined} />
          {linkUnknown && (
            <p id="bn-link-hint" className="mt-1.5 text-[12px] text-amber-700">
              The server doesn’t send back the saved link for banners the app isn’t showing. If this banner has one, enter it again or saving removes it.
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bn-start" className="label">Starts (optional)</label>
            <input id="bn-start" type="datetime-local" className="input" value={f.scheduled} onChange={set('scheduled')} />
          </div>
          <div>
            <label htmlFor="bn-end" className="label">Ends (optional)</label>
            <input id="bn-end" type="datetime-local" className="input" value={f.expires} onChange={set('expires')}
              aria-invalid={!!errors.expires} aria-describedby={errors.expires ? 'bn-expires-err' : undefined} />
            {err('expires')}
          </div>
        </div>

        <SwitchRow id="bn-active" label="Turned on" on={f.isActive} onChange={(v) => setF((s) => ({ ...s, isActive: v }))}>
          The app shows the newest banner that is on and within its dates.
        </SwitchRow>
      </form>
    </Sheet>
  );
}
