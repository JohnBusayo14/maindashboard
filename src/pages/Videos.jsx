import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus, Pencil, Trash2, Eye, EyeOff, Upload, Play, Search, Film,
  ImageIcon, AlertTriangle, Loader2, MoreHorizontal, X,
} from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import Menu, { MenuItem, MenuSeparator } from '../components/ui/Menu.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { fmtDate } from '../components/ui/format.js';

// ─────────────────────────────────────────────────────────────────────────────
// Sunday School video library — admin console.
//
// Same backend as the mobile admin screens (/api/admin/videos/*), reached
// with this dashboard's x-admin-key. Files never pass through our server:
// the backend issues a short-lived signed URL per file and the browser PUTs
// straight to the private Supabase Storage bucket, then asks the backend to
// verify the upload before it goes live.
//
// Save pipeline (Retry resumes at the failed step):
//   metadata → video file → thumbnail → publish (if "Save and publish")
// ─────────────────────────────────────────────────────────────────────────────

const AGE_LABELS = { children: 'Children', teens: 'Teenagers', adults: 'Adults', all: 'All ages' };
const MB = 1024 * 1024;
const PAGE = 24;

const fmtBytes = (n) => (!n ? '—' : n >= MB ? `${(n / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const fmtDur = (s) => {
  if (!s) return null;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}`;
};

function statusOf(v) {
  if (!v.has_video) return v.upload_pending ? ['Upload incomplete', 'danger'] : ['No video', 'danger'];
  return v.published ? ['Published', 'success'] : ['Draft', 'neutral'];
}

export default function Videos() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [editing, setEditing] = useState(null);     // {} new | video
  const [previewing, setPreviewing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const reqId = useRef(0);

  const load = useCallback(async (offset = 0) => {
    const id = ++reqId.current;
    if (offset === 0) setLoading(true);
    try {
      const qs = new URLSearchParams({ status, limit: String(PAGE), offset: String(offset) });
      if (search.trim()) qs.set('search', search.trim());
      const data = await req(`/api/admin/videos?${qs}`);
      if (id !== reqId.current) return;
      setRows((prev) => (offset === 0 ? data.items : [...prev, ...data.items]));
      setNext(data.next_offset);
      setLoadError(null);
    } catch (e) {
      if (id !== reqId.current) return;
      setLoadError(e.message || 'The videos could not be loaded.');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [req, status, search]);

  useEffect(() => {
    const t = setTimeout(() => load(0), search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  useEffect(() => {
    req('/api/admin/videos/meta').then(setMeta).catch(() => {});
  }, [req]);

  const replace = (v) => setRows((prev) => prev.map((r) => (r.id === v.id ? v : r)));

  const togglePublish = async (v) => {
    setBusyId(v.id);
    try {
      const updated = await req(`/api/admin/videos/${v.id}/publish`, 'POST', { published: !v.published });
      replace(updated);
      toast.success(updated.published ? 'Published. Every signed-in member can watch it.' : 'Unpublished. The video is a draft again.');
    } catch (e) {
      toast.error(e.message || 'The video could not be changed.');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (v) => {
    const ok = await confirm({
      title: `Delete “${v.title}”?`,
      message: 'The video and its files are deleted. Course lessons that use it lose their video.',
      confirmLabel: 'Delete video', irreversible: true, typeToConfirm: v.title,
    });
    if (!ok) return;
    setBusyId(v.id);
    try {
      await req(`/api/admin/videos/${v.id}`, 'DELETE');
      setRows((prev) => prev.filter((r) => r.id !== v.id));
      toast.success('Video deleted.');
    } catch (e) {
      toast.error(e.message || 'The video could not be deleted.');
      load(0);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = !!search || status !== 'all';

  return (
    <Page>
      <PageHeader title="Video library"
        description="Short Sunday School videos for the app. Members see only published videos."
        actions={<button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus className="h-4 w-4" /> New video</button>} />

      {meta && meta.storage_configured === false && (
        <div className="mb-5 flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <span className="font-medium">Video storage isn’t set up on the server yet.</span> You can save details as drafts, but uploads and
            playback fail until <code className="font-mono">SUPABASE_URL</code> and <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> are set on the backend.
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
          <input type="search" className="input h-8 py-0 pl-8 pr-7 text-[13px]" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or category" aria-label="Search title or category" />
          {search && (
            <button type="button" onClick={() => setSearch('')} aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-ink"><X className="h-3.5 w-3.5" /></button>
          )}
        </div>
        <Segmented label="Status" value={status} onChange={setStatus}
          options={[{ value: 'all', label: 'All' }, { value: 'draft', label: 'Drafts' }, { value: 'published', label: 'Published' }]} />
      </div>

      {loading && rows.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card overflow-hidden"><div className="aspect-video animate-pulse bg-zinc-100" /><div className="h-24" /></div>
          ))}
        </div>
      ) : loadError ? (
        <div className="card"><EmptyState tone="error" title="The videos could not be loaded" description={loadError}
          action={<button type="button" onClick={() => load(0)} className="btn-ghost btn-sm">Try again</button>} /></div>
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState icon={Film} title={filtered ? 'No videos match' : 'No videos yet'}
            description={filtered ? 'Change the search or the filter.' : 'Upload a video, or paste a YouTube or Vimeo link.'}
            action={!filtered && <button type="button" onClick={() => setEditing({})} className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" /> New video</button>} />
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Videos">
            {rows.map((v) => (
              <VideoCard
                key={v.id}
                v={v}
                busy={busyId === v.id}
                onEdit={() => setEditing(v)}
                onPreview={() => setPreviewing(v)}
                onToggle={() => togglePublish(v)}
                onDelete={() => remove(v)}
              />
            ))}
          </ul>
          {next != null && (
            <div className="mt-6 text-center">
              <button type="button" onClick={() => load(next)} className="btn-ghost">Load more</button>
            </div>
          )}
        </>
      )}

      {editing && (
        <VideoModal
          initial={editing}
          meta={meta}
          req={req}
          toast={toast}
          onClose={() => setEditing(null)}
          onChanged={(v) => {
            setRows((prev) => (prev.some((r) => r.id === v.id) ? prev.map((r) => (r.id === v.id ? v : r)) : [v, ...prev]));
          }}
        />
      )}
      {previewing && <PreviewModal video={previewing} req={req} onClose={() => setPreviewing(null)} />}
    </Page>
  );
}

function VideoCard({ v, busy, onEdit, onPreview, onToggle, onDelete }) {
  const [label, tone] = statusOf(v);
  return (
    <li className="card flex flex-col overflow-hidden">
      <button type="button" onClick={v.has_video ? onPreview : onEdit}
        aria-label={v.has_video ? `Play ${v.title}` : `Edit ${v.title}`}
        className="group relative block aspect-video w-full bg-zinc-100">
        {v.thumbnail_url
          ? <img src={v.thumbnail_url} alt="" className="h-full w-full object-cover" />
          : <div className="flex h-full items-center justify-center text-zinc-400"><Film className="h-10 w-10" aria-hidden="true" /></div>}
        {v.has_video && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30 group-focus-visible:bg-black/30">
            <Play className="h-10 w-10 text-[#fff] opacity-0 drop-shadow transition group-hover:opacity-100 group-focus-visible:opacity-100" fill="white" aria-hidden="true" />
          </span>
        )}
        {fmtDur(v.duration_seconds) && (
          <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[12px] font-medium tabular text-[#fff]">
            {fmtDur(v.duration_seconds)}
          </span>
        )}
      </button>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1.5 flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[15px] font-medium text-ink">{v.title}</h3>
          <StatusBadge tone={tone}>{label}</StatusBadge>
        </div>
        {v.bible_reference && <div className="mb-1 text-[13px] text-brand-700">{v.bible_reference}</div>}
        <div className="text-[13px] text-zinc-600">{[v.category, AGE_LABELS[v.age_group] || v.age_group].filter(Boolean).join(', ')}</div>
        <div className="mt-1 text-[12px] text-zinc-500">
          {[v.file_size_bytes ? fmtBytes(v.file_size_bytes) : null, v.published ? `Published ${fmtDate(v.published_at)}` : `Created ${fmtDate(v.created_at)}`, v.uploaded_by_email].filter(Boolean).join('. ')}
        </div>
        <div className="mt-auto flex items-center gap-2 pt-3">
          <button type="button" onClick={onEdit} className="btn-ghost btn-sm"><Pencil className="h-3.5 w-3.5" /> Edit</button>
          <button type="button" onClick={onToggle} disabled={busy || !v.has_video}
            title={v.has_video ? undefined : 'Add a video link or upload a file first'} className="btn-ghost btn-sm">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : v.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {v.published ? 'Unpublish' : 'Publish'}
          </button>
          <div className="ml-auto">
            <Menu label={`More for ${v.title}`} width="w-44" trigger={(p) => (
              <button {...p} className="btn-icon" aria-label={`More for ${v.title}`} disabled={busy}><MoreHorizontal className="h-4 w-4" /></button>
            )}>
              {v.has_video && <MenuItem icon={Play} onSelect={onPreview}>Play</MenuItem>}
              <MenuItem icon={Pencil} onSelect={onEdit}>Edit</MenuItem>
              <MenuSeparator />
              <MenuItem icon={Trash2} danger onSelect={onDelete}>Delete</MenuItem>
            </Menu>
          </div>
        </div>
      </div>
    </li>
  );
}

// ── Create / edit + upload ───────────────────────────────────────────────────

const LIMITS = { title: 120, description: 2000, bible_reference: 120, category: 60 };
const formOf = (v) => ({
  title: v?.title || '', description: v?.description || '', bible_reference: v?.bible_reference || '',
  category: v?.category || '', age_group: v?.age_group || 'all', video_url: v?.video_url || '',
});

function readDuration(file) {
  return new Promise((resolve) => {
    const el = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (d) => { URL.revokeObjectURL(url); resolve(Number.isFinite(d) && d > 0 ? d : null); };
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(null);
    setTimeout(() => done(null), 8000);
    el.src = url;
  });
}

function putFile(url, file, headers, onProgress, xhrRef) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open('PUT', url);
    Object.entries(headers || {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = '';
      try { const b = JSON.parse(xhr.responseText); msg = b.message || b.error || ''; } catch { /* not JSON */ }
      reject(Object.assign(new Error(msg ? `Upload failed: ${msg}` : `Upload failed (HTTP ${xhr.status}).`), { stage: 'upload' }));
    };
    xhr.onerror = () => reject(Object.assign(new Error('Network error during upload. Check your connection and retry.'), { stage: 'upload' }));
    xhr.onabort = () => reject(Object.assign(new Error('Upload cancelled.'), { stage: 'upload', cancelled: true }));
    xhr.send(file);
  });
}

function VideoModal({ initial, meta, req, toast, onClose, onChanged }) {
  const confirm = useConfirm();
  const [video, setVideo] = useState(initial.id ? initial : null);
  const [form, setForm] = useState(formOf(initial));
  const [errors, setErrors] = useState({});
  const [videoFile, setVideoFile] = useState(null);   // { file, duration }
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState(null);
  const [phase, setPhase] = useState('idle');          // idle | saving | video | thumbnail | publishing
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState(null);        // { message, publish }
  const xhrRef = useRef(null);
  const failedStage = useRef({ video: null, thumbnail: null });
  const busy = phase !== 'idle';

  const limits = {
    video: meta?.max_video_bytes || 50 * MB,
    thumb: meta?.max_thumbnail_bytes || 5 * MB,
    videoTypes: meta?.video_types || ['video/mp4', 'video/quicktime', 'video/x-m4v'],
    imageTypes: meta?.image_types || ['image/jpeg', 'image/png', 'image/webp'],
  };
  const suggestions = meta?.suggested_categories || [];

  useEffect(() => () => { if (thumbPreview) URL.revokeObjectURL(thumbPreview); }, [thumbPreview]);

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined, ...(k === 'video_url' ? { file: undefined } : {}) })); };
  const dirty = Object.keys(form).some((k) => String(form[k]).trim() !== String(formOf(video)[k]).trim());

  const onVideo = async (file) => {
    if (!file) return;
    if (!limits.videoTypes.includes(file.type)) return toast.error('Please choose an MP4 or MOV video.');
    if (file.size > limits.video) return toast.error(`This video is ${fmtBytes(file.size)}; the limit is ${fmtBytes(limits.video)}. Export at 720p and try again.`);
    setVideoFile({ file, duration: await readDuration(file) });
    setErrors((e) => ({ ...e, file: undefined }));
    setForm((f) => ({ ...f, video_url: '' }));   // an uploaded file replaces any link
    failedStage.current.video = null;
  };

  const onThumb = (file) => {
    if (!file) return;
    if (!limits.imageTypes.includes(file.type)) return toast.error('Please choose a JPEG, PNG or WebP image.');
    if (file.size > limits.thumb) return toast.error(`Image is ${fmtBytes(file.size)}; the limit is ${fmtBytes(limits.thumb)}.`);
    setThumbFile(file);
    setThumbPreview(URL.createObjectURL(file));
    failedStage.current.thumbnail = null;
  };

  const sendFile = async (id, kind, file, duration) => {
    setPhase(kind);
    setProgress(0);
    try {
      if (failedStage.current[kind] === 'complete') {
        try {
          return await req(`/api/admin/videos/${id}/complete-upload`, 'POST', { kind, duration_seconds: duration });
        } catch (e) {
          if (e.status !== 409) throw Object.assign(e, { stage: 'complete' });
        }
      }
      const ticket = await req(`/api/admin/videos/${id}/upload-url`, 'POST', {
        kind, content_type: file.type, size_bytes: file.size,
      }).catch((e) => { throw Object.assign(e, { stage: 'request' }); });
      await putFile(ticket.upload_url, file, ticket.headers, setProgress, xhrRef);
      setProgress(1);
      const updated = await req(`/api/admin/videos/${id}/complete-upload`, 'POST', { kind, duration_seconds: duration })
        .catch((e) => { throw Object.assign(e, { stage: 'complete' }); });
      failedStage.current[kind] = null;
      return updated;
    } catch (e) {
      failedStage.current[kind] = e.stage || null;
      throw e;
    } finally {
      xhrRef.current = null;
    }
  };

  const save = async (publish) => {
    if (busy) return;
    const errs = {};
    if (!form.title.trim()) errs.title = 'Give the video a title.';
    if (!form.category.trim()) errs.category = 'Choose or type a category.';
    for (const [k, max] of Object.entries(LIMITS)) if (form[k].trim().length > max) errs[k] = `Keep it to ${max} characters.`;
    if (form.video_url.trim() && !/^https:\/\//i.test(form.video_url.trim())) errs.video_url = 'The link must start with https://';
    if (publish && !videoFile && !form.video_url.trim() && !video?.has_video) errs.file = 'Paste a video link or choose a video file before publishing.';
    if (Object.keys(errs).length) return setErrors(errs);

    setFailure(null);
    let current = video;
    try {
      if (!current || dirty) {
        setPhase('saving');
        current = current
          ? await req(`/api/admin/videos/${current.id}`, 'PATCH', form)
          : await req('/api/admin/videos', 'POST', form);
        setVideo(current);
        setForm(formOf(current));
        onChanged(current);
      }
      if (videoFile) {
        current = await sendFile(current.id, 'video', videoFile.file, videoFile.duration);
        setVideo(current); onChanged(current); setVideoFile(null);
      }
      if (thumbFile) {
        current = await sendFile(current.id, 'thumbnail', thumbFile, null);
        setVideo(current); onChanged(current); setThumbFile(null);
      }
      if (publish && !current.published) {
        setPhase('publishing');
        current = await req(`/api/admin/videos/${current.id}/publish`, 'POST', { published: true });
        setVideo(current); onChanged(current);
      }
      toast.success(current.published ? 'Saved. The video is live in the app.' : 'Saved as a draft.');
      onClose();
    } catch (e) {
      if (e.fields) setErrors(e.fields);
      setFailure({ message: e.message || 'Something went wrong.', publish, cancelled: !!e.cancelled });
    } finally {
      setPhase('idle');
    }
  };

  const close = async () => {
    if (phase === 'video' || phase === 'thumbnail') {
      const ok = await confirm({
        title: 'Cancel the upload?',
        message: 'The file stops uploading. The details you saved stay as a draft.',
        confirmLabel: 'Cancel upload', cancelLabel: 'Keep uploading',
      });
      if (!ok) return;
      xhrRef.current?.abort();
    }
    onClose();
  };

  const phaseText = {
    saving: 'Saving details…',
    video: progress < 1 ? `Uploading video… ${Math.round(progress * 100)}%` : 'Verifying video…',
    thumbnail: progress < 1 ? `Uploading thumbnail… ${Math.round(progress * 100)}%` : 'Verifying thumbnail…',
    publishing: 'Publishing…',
  }[phase];

  const fileState = form.video_url.trim() ? 'Using the video link above. Choosing a file replaces it.' : videoFile
    ? `${videoFile.file.name}, ${fmtBytes(videoFile.file.size)}${fmtDur(videoFile.duration) ? `, ${fmtDur(videoFile.duration)}` : ''}. It uploads when you save.`
    : video?.has_video
      ? `Uploaded, ${fmtBytes(video.file_size_bytes)}${fmtDur(video.duration_seconds) ? `, ${fmtDur(video.duration_seconds)}` : ''}`
      : video?.upload_pending ? 'The last upload didn’t finish. Choose the file again.' : 'No file chosen';

  return (
    <Modal
      open
      onClose={close}
      title={video ? 'Edit video' : 'New video'}
      sub={video ? statusOf(video)[0] : 'Saved as a draft until you publish.'}
      size="lg"
      footer={
        <>
          <button type="button" onClick={close} className="btn-ghost">{busy ? 'Cancel upload' : 'Close'}</button>
          <button type="button" onClick={() => save(false)} disabled={busy} className="btn-ghost">
            {video?.published ? 'Save changes' : 'Save as draft'}
          </button>
          {!video?.published && (
            <button type="button" onClick={() => save(true)} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Save and publish
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {failure && (
          <div role="alert" className={`sm:col-span-2 flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-[13px] ${
            failure.cancelled ? 'border-zinc-200 bg-zinc-50 text-zinc-700' : 'border-red-200 bg-red-50 text-red-700'}`}>
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="flex-1">{failure.message}</div>
            <button type="button" onClick={() => save(failure.publish)} disabled={busy} className="btn-ghost btn-sm">Retry</button>
          </div>
        )}

        <Field id="vid-title" label="Title" error={errors.title} count={`${form.title.length}/${LIMITS.title}`} span>
          <input id="vid-title" className="input" value={form.title} maxLength={LIMITS.title} disabled={busy}
            onChange={(e) => set('title', e.target.value)} placeholder="David and Goliath" />
        </Field>
        <Field id="vid-description" label="Description" error={errors.description} count={`${form.description.length}/${LIMITS.description}`} span>
          <textarea id="vid-description" className="input min-h-[96px]" value={form.description} maxLength={LIMITS.description} disabled={busy}
            onChange={(e) => set('description', e.target.value)} placeholder="What will children learn from this video?" />
        </Field>
        <Field id="vid-ref" label="Bible reference" error={errors.bible_reference}>
          <input id="vid-ref" className="input" value={form.bible_reference} maxLength={LIMITS.bible_reference} disabled={busy}
            onChange={(e) => set('bible_reference', e.target.value)} placeholder="1 Samuel 17:1–50" />
        </Field>
        <Field id="vid-age" label="Age group" error={errors.age_group}>
          <select id="vid-age" className="input" value={form.age_group} disabled={busy} onChange={(e) => set('age_group', e.target.value)}>
            {(meta?.age_groups || Object.keys(AGE_LABELS)).map((a) => <option key={a} value={a}>{AGE_LABELS[a] || a}</option>)}
          </select>
        </Field>
        <Field id="vid-category" label="Category" error={errors.category} span>
          <input id="vid-category" className="input" list="video-category-options" value={form.category} maxLength={LIMITS.category} disabled={busy}
            onChange={(e) => set('category', e.target.value)} placeholder="Pick a suggestion or type your own" />
          <datalist id="video-category-options">
            {suggestions.map((c) => <option key={c} value={c} />)}
          </datalist>
          {suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestions.map((c) => (
                <button key={c} type="button" disabled={busy} onClick={() => set('category', c)} aria-pressed={form.category === c}
                  className={`rounded-full border px-2.5 py-1 text-[12px] font-medium ${
                    form.category === c ? 'border-brand-600 bg-brand-600 text-[#fff]' : 'border-zinc-200 bg-raised text-zinc-600 hover:bg-zinc-50'}`}>
                  {c}
                </button>
              ))}
            </div>
          )}
        </Field>

        <Field id="vid-url" label="Video link" error={errors.video_url} span>
          <input id="vid-url" type="url" aria-describedby="vid-url-hint" className="input" value={form.video_url} disabled={busy || !!videoFile} inputMode="url" maxLength={500}
            onChange={(e) => set('video_url', e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
          <p id="vid-url-hint" className="mt-1 text-[12px] text-zinc-500">A YouTube, Vimeo or direct .mp4 link publishes without an upload. Or leave it empty and upload a file below.</p>
        </Field>

        <Field label={`Or upload a video file: MP4 or MOV, up to ${fmtBytes(limits.video)}`} error={errors.file} span>
          <label className={`flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-zinc-300 px-3 py-3 hover:bg-zinc-50 focus-within:ring-2 focus-within:ring-brand-500 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            <Film className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
            <span className="flex-1 text-[13px] text-zinc-700">{fileState}</span>
            <span className="btn-ghost btn-sm">{videoFile || video?.has_video ? 'Replace' : 'Choose file'}</span>
            <input type="file" className="sr-only" accept={limits.videoTypes.join(',')}
              onChange={(e) => { onVideo(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </Field>

        <Field label="Thumbnail: a 16:9 image (optional)" span>
          <div className="flex items-center gap-3">
            <div className="aspect-video w-36 shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-zinc-100">
              {thumbPreview || video?.thumbnail_url
                ? <img src={thumbPreview || video.thumbnail_url} alt="" className="h-full w-full object-cover" />
                : <div className="flex h-full items-center justify-center text-zinc-400"><ImageIcon className="h-6 w-6" aria-hidden="true" /></div>}
            </div>
            <label className={`btn-ghost btn-sm cursor-pointer focus-within:ring-2 focus-within:ring-brand-500 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
              {thumbPreview || video?.thumbnail_url ? 'Change image' : 'Choose image'}
              <input type="file" className="sr-only" accept={limits.imageTypes.join(',')}
                onChange={(e) => { onThumb(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
        </Field>

        {busy && (
          <div className="sm:col-span-2" role="status" aria-live="polite">
            <div className="mb-1.5 text-[13px] font-medium text-zinc-700">{phaseText}</div>
            {(phase === 'video' || phase === 'thumbnail') && (
              <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function Field({ id, label, error, count, span, children }) {
  return (
    <div className={span ? 'sm:col-span-2' : ''}>
      <div className="flex items-baseline justify-between">
        {id ? <label htmlFor={id} className="label">{label}</label> : <div className="label">{label}</div>}
        {count && <span className="tabular text-[12px] text-zinc-500">{count}</span>}
      </div>
      {children}
      {error && <p role="alert" className="mt-1 text-[12px] font-medium text-red-600">{error}</p>}
    </div>
  );
}

// ── Preview ──────────────────────────────────────────────────────────────────

function PreviewModal({ video, req, onClose }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let cancelled = false;
    req(`/api/admin/videos/${video.id}/playback`)
      .then((d) => !cancelled && setState({ url: d.url, source: d.source }))
      .catch((e) => !cancelled && setState({ error: e.message || 'The video could not be loaded.' }));
    return () => { cancelled = true; };
  }, [req, video.id]);

  return (
    <Modal open onClose={onClose} title={video.title} sub={statusOf(video)[0]} size="xl">
      {state.loading && <div className="flex aspect-video items-center justify-center rounded-lg bg-black"><Loader2 className="h-8 w-8 animate-spin text-white" /></div>}
      {state.error && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{state.error}</div>}
      {state.url && (state.source === 'youtube' || state.source === 'vimeo') && (
        <iframe src={state.url} title={video.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="aspect-video w-full rounded-lg bg-black" />
      )}
      {state.url && state.source !== 'youtube' && state.source !== 'vimeo' && (
        <video src={state.url} controls autoPlay playsInline className="aspect-video w-full rounded-lg bg-black" />
      )}
      {video.description && <p className="mt-3 whitespace-pre-line text-sm text-zinc-600">{video.description}</p>}
    </Modal>
  );
}
