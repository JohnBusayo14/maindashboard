// pages/Notifications.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Engagement › Notifications. Every message lands on the app's Notifications
// page and, if chosen, goes out as a phone push. The page lists what was sent
// (including the automatic "new video / new book" messages) and the automatic
// pushes still waiting. "New notification" (or ?new=1) opens the composer.
// People who switched notifications off in their profile get no push, but the
// message still shows in their app.
// Backend: routes/appNotifications.js, routes/push.js.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Clock, Send, Trash2, X } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import Sheet from '../components/ui/Sheet.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { SwitchRow } from '../components/ui/Switch.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { fmtDateTime, fmtNumber, timeAgo } from '../components/ui/format.js';

const AUDIENCES = [
  { v: 'all',     label: 'Everyone' },
  { v: 'premium', label: 'Premium and free-trial users' },
  { v: 'free',    label: 'Everyone else' },
  { v: 'email',   label: 'One person (by email)' },
];
// Quiz, Rewards and Premium exist only in the new app; older versions ignore them.
const SCREEN_LABELS = {
  Library: 'Library (home)', HomeScreen: 'Sunday School lessons', PaymentScreen: 'Payment screen',
  VideoLibrary: 'Video library', Bible: 'Bible', Notifications: 'Notifications page',
  Quiz: 'Bible quiz (new app only)', Rewards: 'Rewards (new app only)', Premium: 'Premium (new app only)',
};
const KIND = {
  announcement: ['Sent by you', 'info'],
  video_new:    ['New video', 'neutral'],
  book_new:     ['New book', 'neutral'],
  book_update:  ['Book update', 'neutral'],
  payment:      ['Payment', 'success'],
  account:      ['Account', 'neutral'],
};
const kindBadge = (k) => {
  const [label, tone] = KIND[k] || [String(k || 'Other'), 'neutral'];
  return <StatusBadge tone={tone}>{label}</StatusBadge>;
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = { title: '', body: '', audience: 'all', email: '', linkType: 'none', linkValue: '', push: true };

export default function Notifications() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const composing = params.get('new') === '1';
  const setComposing = (on) => setParams(on ? { new: '1' } : {}, { replace: true });

  const [rows, setRows]       = useState([]);
  const [devices, setDevices] = useState(null);
  const [screens, setScreens] = useState(Object.keys(SCREEN_LABELS));
  const [queue, setQueue]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [kind, setKind]       = useState('all');   // all | admin | auto

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [d, p] = await Promise.all([
        req('/api/admin/app-notifications'),
        req('/api/admin/push').catch(() => null),
      ]);
      setRows(d.notifications || []);
      setDevices({ total: d.devices || 0, signedIn: d.signedInDevices || 0 });
      if (Array.isArray(d.screens)) setScreens(d.screens);
      setQueue(p?.queued || []);
    } catch (e) {
      setError(e.status === 404 ? 'The server doesn’t have app notifications yet. Deploy the backend first.' : (e.message || 'Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const remove = async (n) => {
    if (!(await confirm({
      title: `Remove “${n.title}” from the app?`,
      message: 'It disappears from everyone’s Notifications page. A phone push that already went out can’t be taken back.',
      confirmLabel: 'Remove notification', irreversible: false,
    }))) return;
    try {
      await req(`/api/admin/app-notifications/${n.id}`, 'DELETE');
      toast.success('Notification removed from the app.');
      load();
    } catch (err) {
      toast.error(err.message || 'The notification could not be removed. Try again.');
    }
  };

  const cancelQueued = async (q) => {
    try {
      await req(`/api/admin/push/queue/${encodeURIComponent(q.key)}`, 'DELETE');
      toast.success('Automatic push cancelled.');
      load();
    } catch (err) {
      toast.error(err.message || 'The push could not be cancelled. Try again.');
    }
  };

  const audienceLabel = (n) => (n.audience === 'email' ? n.target_email : (AUDIENCES.find((a) => a.v === n.audience)?.label || n.audience));
  const mine = rows.filter((n) => n.kind === 'announcement').length;
  const shown = kind === 'all' ? rows : rows.filter((n) => (kind === 'admin') === (n.kind === 'announcement'));

  const columns = [
    { id: 'title', header: 'Notification', hideable: false, sortValue: (n) => n.title, cell: (n) => (
      <div className="min-w-0 max-w-[380px]">
        <div className="truncate font-medium text-ink" title={n.title}>{n.title}</div>
        {n.body && <div className="line-clamp-2 text-[12px] text-zinc-500">{n.body}</div>}
        <div className="mt-1 sm:hidden">{kindBadge(n.kind)}</div>
      </div>
    ) },
    { id: 'kind', header: 'Type', hideBelow: 'sm', sortValue: (n) => n.kind, cell: (n) => kindBadge(n.kind) },
    { id: 'audience', header: 'Sent to', hideBelow: 'md', sortValue: audienceLabel, cell: (n) => <span className="block max-w-[200px] truncate text-zinc-700" title={audienceLabel(n)}>{audienceLabel(n)}</span> },
    { id: 'push', header: 'Phone push', hideBelow: 'lg', sortValue: (n) => (n.pushed ? Number(n.push_sent) || 0 : -1), cell: (n) => (n.pushed ? (
      <span className="whitespace-nowrap tabular text-zinc-700">
        {fmtNumber(n.push_sent)} sent{Number(n.push_failed) ? <span className="text-red-700">, {fmtNumber(n.push_failed)} failed</span> : null}
      </span>
    ) : <span className="text-zinc-500">In the app only</span>) },
    { id: 'sent', header: 'Sent', sortValue: (n) => n.created_at, cell: (n) => (
      <time dateTime={n.created_at} title={fmtDateTime(n.created_at)} className="whitespace-nowrap text-zinc-600">{timeAgo(n.created_at)}</time>
    ) },
  ];

  return (
    <Page>
      <PageHeader title="Notifications"
        description="Messages show on the app’s Notifications page and, if you choose, as a phone push. New videos and books are announced automatically."
        actions={<button type="button" className="btn-primary" onClick={() => setComposing(true)}><Send className="h-4 w-4" /> New notification</button>} />

      <dl className="mb-5 grid grid-cols-2 rounded-lg border border-zinc-200 sm:max-w-md sm:divide-x sm:divide-zinc-200">
        {[
          ['Phones that can get pushes', devices?.total],
          ['Signed in on those phones', devices?.signedIn],
        ].map(([label, value]) => (
          <div key={label} className="px-4 py-3">
            <dt className="text-[12px] text-zinc-500">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular text-ink">
              {value == null ? <span className="inline-block h-5 w-10 animate-pulse rounded bg-zinc-100" aria-label="Loading" /> : fmtNumber(value)}
            </dd>
          </div>
        ))}
      </dl>

      {queue.length > 0 && (
        <section aria-labelledby="queue-title" className="mb-5 rounded-lg border border-zinc-200">
          <h2 id="queue-title" className="flex items-center gap-2 border-b border-zinc-200 bg-surface px-4 py-2.5 text-[13px] font-medium text-ink">
            <Clock className="h-4 w-4 text-zinc-400" aria-hidden="true" /> Automatic pushes waiting to go out
          </h2>
          <ul className="divide-y divide-zinc-200">
            {queue.map((q) => (
              <li key={q.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13px]">
                {kindBadge(q.kind)}
                <span className="min-w-0 truncate font-mono text-zinc-700">{q.ref}</span>
                <span className="text-zinc-500">goes out <time dateTime={q.due_at}>{fmtDateTime(q.due_at)}</time></span>
                <button type="button" onClick={() => cancelQueued(q)} className="btn-ghost btn-sm ml-auto" aria-label={`Cancel the push for ${q.ref}`}>
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DataTable label="Sent notifications" columns={columns} rows={shown} loading={loading} error={error} onRetry={load}
        searchText={(n) => `${n.title} ${n.body || ''} ${audienceLabel(n)}`} searchPlaceholder="Search title or message"
        initialSort={{ id: 'sent', dir: 'desc' }} storageKey="notifications"
        filters={<Segmented label="Type" value={kind} onChange={setKind} options={[
          { value: 'all', label: 'All', count: rows.length },
          { value: 'admin', label: 'Sent by you', count: mine },
          { value: 'auto', label: 'Automatic', count: rows.length - mine },
        ]} />}
        rowLabel={(n) => n.title}
        rowActions={(n) => [{ label: 'Remove from the app', icon: Trash2, danger: true, onSelect: () => remove(n) }]}
        empty={rows.length === 0
          ? { icon: Bell, title: 'Nothing sent yet', description: 'Messages you send and the automatic ones for new videos and books appear here.', action: <button type="button" className="btn-primary btn-sm" onClick={() => setComposing(true)}><Send className="h-4 w-4" /> New notification</button> }
          : { icon: Bell, title: 'No notifications match', description: 'Try another word or type.' }} />

      {composing && (
        <Composer req={req} toast={toast} screens={screens} onClose={() => setComposing(false)}
          onSent={() => { setComposing(false); load(); }} />
      )}
    </Page>
  );
}

function Composer({ req, toast, screens, onClose, onSent }) {
  const confirm = useConfirm();
  const [form, setForm]     = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [books, setBooks]   = useState([]);
  const [reach, setReach]   = useState(null);
  const [sending, setSending] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify(EMPTY);

  useEffect(() => {
    req('/api/books?include=unavailable').then((b) => setBooks(Array.isArray(b) ? b : [])).catch(() => setBooks([]));
  }, [req]);

  // How many phones the chosen audience would reach.
  useEffect(() => {
    if (form.audience === 'email' && !EMAIL.test(form.email)) { setReach(null); return undefined; }
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ audience: form.audience, ...(form.audience === 'email' ? { email: form.email } : {}) });
      req(`/api/admin/app-notifications/audience?${qs}`).then((r) => setReach(r.devices)).catch(() => setReach(null));
    }, 300);
    return () => clearTimeout(t);
  }, [req, form.audience, form.email]);

  const close = async () => {
    if (dirty && !(await confirm({ title: 'Discard this notification?', message: 'What you’ve written isn’t saved.', confirmLabel: 'Discard', cancelLabel: 'Keep writing' }))) return;
    onClose();
  };

  const who = form.audience === 'email' ? form.email.trim() : AUDIENCES.find((a) => a.v === form.audience)?.label.toLowerCase();

  const send = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.title.trim()) errs.title = 'Add a title.';
    if (form.audience === 'email' && !EMAIL.test(form.email.trim())) errs.email = 'Enter an email address like name@example.com.';
    if (form.linkType === 'book' && !form.linkValue) errs.link = 'Choose a book.';
    if (form.linkType === 'url' && !/^https:\/\/\S{4,}$/i.test(form.linkValue.trim())) errs.link = 'Enter a web address that starts with https://';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (!(await confirm({
      title: `Send “${form.title.trim()}” to ${who}?`,
      message: form.push
        ? `It shows in the app and goes out as a push to ${reach == null ? 'every matching phone' : `${fmtNumber(reach)} phone${reach === 1 ? '' : 's'}`} straight away. A push can’t be taken back.`
        : 'It shows on the app’s Notifications page only, with no phone push.',
      confirmLabel: 'Send notification', danger: false,
    }))) return;
    setSending(true);
    try {
      const d = await req('/api/admin/app-notifications', 'POST', {
        title: form.title.trim(),
        body:  form.body.trim(),
        audience: form.audience,
        email: form.audience === 'email' ? form.email.trim() : undefined,
        link:  { type: form.linkType, value: form.linkValue.trim() },
        push:  form.push,
      });
      if (d.push) {
        const extra = d.push.failed ? ` ${d.push.failed} failed (${(d.push.errors || []).join(', ')}).` : '';
        toast.success(`Sent. Pushed to ${fmtNumber(d.push.sent)} phone${d.push.sent === 1 ? '' : 's'}.${extra}`);
      } else {
        toast.success('Sent to the app’s Notifications page.');
      }
      onSent();
    } catch (err) {
      toast.error(err.message || 'The notification could not be sent. Try again.');
    } finally {
      setSending(false);
    }
  };

  const err = (k) => errors[k] && <p id={`nt-${k}-err`} className="mt-1.5 text-[12px] text-red-700">{errors[k]}</p>;
  const described = (k, hint) => (errors[k] ? `nt-${k}-err` : hint);

  return (
    <Sheet open onClose={close} size="xl" title="New notification" sub="Check the preview, then send. You’ll be asked to confirm."
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={close}>Cancel</button>
          <button type="submit" form="notify-form" className="btn-primary" disabled={sending}>
            <Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send notification'}
          </button>
        </>
      )}>
      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <form id="notify-form" onSubmit={send} noValidate className="space-y-4">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="nt-title" className="label">Title</label>
              <span className="text-[12px] tabular text-zinc-500" aria-live="polite">{form.title.length}/80</span>
            </div>
            <input id="nt-title" className="input" maxLength={80} value={form.title} data-autofocus
              placeholder="For example: This Sunday’s lesson is ready" onChange={(e) => set({ title: e.target.value })}
              aria-invalid={!!errors.title} aria-describedby={described('title')} />
            {err('title')}
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="nt-body" className="label">Message (optional)</label>
              <span className="text-[12px] tabular text-zinc-500">{form.body.length}/400</span>
            </div>
            <textarea id="nt-body" className="input min-h-[96px]" maxLength={400} value={form.body} onChange={(e) => set({ body: e.target.value })} />
          </div>
          <div className="grid gap-4">
            <div>
              <label htmlFor="nt-audience" className="label">Send to</label>
              <select id="nt-audience" className="input" value={form.audience} onChange={(e) => set({ audience: e.target.value })}>
                {AUDIENCES.map((a) => <option key={a.v} value={a.v}>{a.label}</option>)}
              </select>
            </div>
            {form.audience === 'email' && (
              <div>
                <label htmlFor="nt-email" className="label">Their email</label>
                <input id="nt-email" className="input" type="email" value={form.email} placeholder="name@example.com" spellCheck={false} autoComplete="off"
                  onChange={(e) => set({ email: e.target.value })} aria-invalid={!!errors.email} aria-describedby={described('email')} />
                {err('email')}
              </div>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nt-link" className="label">When tapped, open</label>
              <select id="nt-link" className="input" value={form.linkType}
                onChange={(e) => set({ linkType: e.target.value, linkValue: e.target.value === 'screen' ? screens[0] : '' })}>
                <option value="none">The notification itself</option>
                <option value="screen">A screen in the app</option>
                <option value="book">A book</option>
                <option value="url">A web page</option>
              </select>
            </div>
            {form.linkType === 'screen' && (
              <div>
                <label htmlFor="nt-link-value" className="label">Screen</label>
                <select id="nt-link-value" className="input" value={form.linkValue} onChange={(e) => set({ linkValue: e.target.value })}>
                  {screens.map((s) => <option key={s} value={s}>{SCREEN_LABELS[s] || s}</option>)}
                </select>
              </div>
            )}
            {form.linkType === 'book' && (
              <div>
                <label htmlFor="nt-link-value" className="label">Book</label>
                <select id="nt-link-value" className="input" value={form.linkValue} onChange={(e) => set({ linkValue: e.target.value })}
                  aria-invalid={!!errors.link} aria-describedby={described('link')}>
                  <option value="">Choose a book</option>
                  {books.map((b) => <option key={b.slug} value={b.slug}>{b.title}{b.available === false ? ' (hidden in the app)' : ''}</option>)}
                </select>
                {err('link')}
              </div>
            )}
            {form.linkType === 'url' && (
              <div>
                <label htmlFor="nt-link-value" className="label">Web address</label>
                <input id="nt-link-value" className="input" type="url" value={form.linkValue} placeholder="https://gospelar.com/…" spellCheck={false}
                  onChange={(e) => set({ linkValue: e.target.value })} aria-invalid={!!errors.link} aria-describedby={described('link')} />
                {err('link')}
              </div>
            )}
          </div>
          <SwitchRow id="nt-push" label="Also send as a phone push" on={form.push} onChange={(v) => set({ push: v })}>
            {form.push
              ? (reach == null ? 'Goes to every matching phone straight away.' : `Reaches ${fmtNumber(reach)} phone${reach === 1 ? '' : 's'} now.`)
              : 'It only shows on the app’s Notifications page.'}
            {' '}People who turned notifications off get no push, but still see it in the app.
          </SwitchRow>
        </form>

        <div>
          <div className="mb-2 text-[13px] font-medium text-zinc-700" id="nt-preview">Preview</div>
          <div className="rounded-2xl border border-zinc-200 bg-[#18181b] p-3" role="img"
            aria-label={`Phone preview: ${form.title || 'Notification title'}. ${form.body}`}>
            <div className="rounded-xl bg-[#fafafa] p-3 shadow-sm">
              <div className="mb-1 flex items-center gap-2 text-[11px] text-[#52525b]">
                <span className="flex h-4 w-4 items-center justify-center rounded bg-[#2563eb] text-[9px] font-bold text-[#fff]">G</span>
                Gospelar, now
              </div>
              <div className="break-words text-sm font-semibold text-[#09090b]">{form.title || 'Notification title'}</div>
              <div className="mt-0.5 line-clamp-3 break-words text-[13px] text-[#52525b]">{form.body || 'Your message shows here.'}</div>
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
