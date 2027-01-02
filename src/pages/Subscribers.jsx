// pages/Subscribers.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Money › Subscribers. Three kinds of product, never mixed:
//   Premium           removes ads. Does NOT open Sunday School or books.
//   Sunday School     one age group at a time (Children, Intermediate, Youth, Adult)
//   Books             one book at a time (Prayer Bulletin, Teacher's Guide, …)
// plus the free trial month, which opens everything while it lasts.
// Each has its own end date. ?q= and ?product= are kept in the URL so the
// user sheet can link straight to one person.
// Backend: GET /api/admin/subscriptions, POST /api/admin/grant-access { product }
// (adds the days when they already have it), DELETE /api/revoke/:email?product=
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CreditCard, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { useConfirm } from '../components/ui/ConfirmDialog.jsx';
import { daysLeft, fmtDate, fmtNumber } from '../components/ui/format.js';

const SOURCE = {
  paid: 'Paid',
  bank_transfer: 'Bank transfer',
  granted: 'Given by admin',
  trial: 'Free trial',
  legacy: 'Old plan',
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Subscribers() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const product = params.get('product') || 'all';     // all | premium | trial | ss_<g> | book_<id>

  const [data, setData]       = useState(null);       // { people, counts, catalog }
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [grantFor, setGrantFor] = useState(null);     // { email? } while the window is open

  const setParam = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      setData(await req('/api/admin/subscriptions'));
    } catch (e) {
      setError(e.status === 404 ? 'This page needs the latest server update. Deploy the backend, then try again.' : (e.message || 'Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const catalog = data?.catalog || { classes: [], books: [] };
  const counts  = data?.counts || { people: 0, premium: 0, trial: 0, classes: {}, books: {} };
  const all     = useMemo(() => data?.people || [], [data]);

  const people = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all.filter((p) => {
      if (term && !`${p.email} ${p.name || ''}`.toLowerCase().includes(term)) return false;
      if (product === 'premium') return !!p.premium;
      if (product === 'trial') return !!p.trial;
      if (product.startsWith('ss_')) return p.classes.some((c) => `ss_${c.group}` === product);
      if (product.startsWith('book_')) return p.books.some((b) => `book_${b.id}` === product);
      return true;
    });
  }, [all, q, product]);

  const classHolders = useMemo(() => all.filter((p) => p.classes.length).length, [all]);
  const bookHolders  = useMemo(() => all.filter((p) => p.books.length).length, [all]);

  const revoke = async (p, prod, label) => {
    const everything = prod === 'everything';
    const thing = everything ? '' : label.replace(/^the /, '');
    if (!(await confirm({
      title: everything ? `Remove everything from ${p.email}?` : `Remove ${label} from ${p.email}?`,
      message: everything
        ? 'Premium, the free trial, every Sunday School class and every book end now. You can give them back later with Give access.'
        : `${thing.charAt(0).toUpperCase()}${thing.slice(1)} ends now. Nothing else they hold changes, and you can give it back later with Give access.`,
      confirmLabel: everything ? 'Remove everything' : 'Remove', irreversible: false,
    }))) return;
    try {
      await req(`/api/revoke/${encodeURIComponent(p.email)}?product=${encodeURIComponent(prod)}`, 'DELETE');
      toast.success(everything ? `Removed everything from ${p.email}.` : `Removed ${label} from ${p.email}.`);
      load();
    } catch (e) {
      toast.error(e.message || 'It could not be removed. Try again.');
    }
  };

  const none = (p) => <span className="text-[12px] text-zinc-400">{p.trial ? 'Open during the trial' : '—'}</span>;

  const columns = [
    { id: 'person', header: 'Person', hideable: false, sortValue: (p) => (p.name || p.email).toLowerCase(), cell: (p) => {
      const left = daysLeft(p.next_end);
      return (
        <div className="min-w-0 max-w-[220px]">
          <div className="truncate font-medium text-ink" title={p.name || p.email}>{p.name || p.email}</div>
          {p.name && <div className="truncate text-[12px] text-zinc-500" title={p.email}>{p.email}</div>}
          {p.next_end && (
            <div className={`mt-0.5 text-[12px] ${left <= 14 ? 'font-medium text-amber-700' : 'text-zinc-500'}`}>
              Next ends {fmtDate(p.next_end)}{left != null && left <= 14 ? `, in ${left} day${left === 1 ? '' : 's'}` : ''}
            </div>
          )}
        </div>
      );
    } },
    { id: 'premium', header: 'Premium (no ads)', sortValue: (p) => (p.trial || p.premium ? 0 : 1), cell: (p) => (
      <div className="flex flex-col items-start gap-1.5">
        {p.trial && <Holding tone="warning" label="Free trial, everything" until={p.trial.until} onRemove={() => revoke(p, 'trial', 'the free trial')} />}
        {p.premium && <Holding label="Premium" until={p.premium.until} source={p.premium.source} onRemove={() => revoke(p, 'premium', 'Premium')} />}
        {!p.trial && !p.premium && <span className="text-[12px] text-zinc-400">—</span>}
      </div>
    ) },
    { id: 'classes', header: 'Sunday School', sortValue: (p) => -p.classes.length, cell: (p) => (
      <div className="flex flex-col items-start gap-1.5">
        {p.classes.length ? p.classes.map((c) => (
          <Holding key={c.group} label={c.label} until={c.until} source={c.source} onRemove={() => revoke(p, `ss_${c.group}`, `the ${c.label} class`)} />
        )) : none(p)}
      </div>
    ) },
    { id: 'books', header: 'Books', sortValue: (p) => -p.books.length, cell: (p) => (
      <div className="flex flex-col items-start gap-1.5">
        {p.books.length ? p.books.map((b) => (
          <Holding key={b.id} label={b.label} until={b.until} source={b.source} onRemove={() => revoke(p, `book_${b.id}`, b.label)} />
        )) : none(p)}
      </div>
    ) },
  ];

  const filtered = !!q || product !== 'all';
  return (
    <Page>
      <PageHeader title="Subscribers"
        description="Premium, Sunday School classes and books are separate: each is bought, given and removed on its own, with its own end date. Premium only removes ads."
        actions={(
          <button type="button" onClick={() => setGrantFor({})} className="btn-primary" disabled={!data}>
            <Plus className="h-4 w-4" /> Give access
          </button>
        )} />

      <dl className="mb-5 grid grid-cols-2 rounded-lg border border-zinc-200 sm:grid-cols-5 sm:divide-x sm:divide-zinc-200">
        {[
          ['People', counts.people],
          ['Premium', counts.premium],
          ['Free trial', counts.trial],
          ['Sunday School', classHolders],
          ['Books', bookHolders],
        ].map(([label, value]) => (
          <div key={label} className="px-4 py-3">
            <dt className="text-[12px] text-zinc-500">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular text-ink">
              {!data && loading ? <span className="inline-block h-5 w-10 animate-pulse rounded bg-zinc-100" aria-label="Loading" /> : fmtNumber(value)}
            </dd>
          </div>
        ))}
      </dl>

      <DataTable label="Subscribers" columns={columns} rows={people} rowKey={(p) => p.email}
        loading={loading && !data} error={error} onRetry={load}
        onSearch={(v) => setParam({ q: v })} searchValue={q} searchPlaceholder="Search name or email"
        initialSort={{ id: 'person', dir: 'asc' }} storageKey="subscribers"
        filters={<>
          <label htmlFor="subs-product" className="sr-only">Product</label>
          <select id="subs-product" className="input h-8 w-auto py-0 text-[13px]" value={product} onChange={(e) => setParam({ product: e.target.value })}>
            <option value="all">Everything ({counts.people})</option>
            <option value="premium">Premium ({counts.premium})</option>
            <option value="trial">Free trial ({counts.trial})</option>
            {catalog.classes.length > 0 && (
              <optgroup label="Sunday School">
                {catalog.classes.map((c) => <option key={c.id} value={`ss_${c.id}`}>{c.label} ({counts.classes?.[c.id] || 0})</option>)}
              </optgroup>
            )}
            {catalog.books.length > 0 && (
              <optgroup label="Books">
                {catalog.books.map((b) => <option key={b.id} value={`book_${b.id}`}>{b.label} ({counts.books?.[b.id] || 0})</option>)}
              </optgroup>
            )}
          </select>
          {filtered && (
            <button type="button" className="btn-ghost btn-sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button>
          )}
        </>}
        rowLabel={(p) => p.email}
        rowActions={(p) => [
          { label: 'Give more', icon: Plus, onSelect: () => setGrantFor({ email: p.email }) },
          { label: 'Remove everything', icon: Trash2, danger: true, onSelect: () => revoke(p, 'everything') },
        ]}
        empty={counts.people === 0 && !filtered
          ? { icon: CreditCard, title: 'Nobody holds anything yet', description: 'People appear here when they pay, start the free trial or are given access.', action: <button type="button" className="btn-primary btn-sm" onClick={() => setGrantFor({})}><Plus className="h-4 w-4" /> Give access</button> }
          : { icon: CreditCard, title: 'Nobody matches', description: 'Try another name or email, or clear the filters.' }} />

      {grantFor && (
        <GrantModal email={grantFor.email || ''} catalog={catalog} req={req} toast={toast}
          onClose={() => setGrantFor(null)} onSaved={() => { setGrantFor(null); load(); }} />
      )}
    </Page>
  );
}

// One product a person holds: name, end date, where it came from, and ×.
function Holding({ label, until, source, tone, onRemove }) {
  const left = daysLeft(until);
  const soon = left != null && left <= 14;
  return (
    <div className="flex flex-col items-start">
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        {tone ? <StatusBadge tone={tone}>{label}</StatusBadge> : <span className="text-[13px] font-medium text-ink">{label}</span>}
        <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} title={`Remove ${label}`}
          className="rounded p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 focus-visible:text-red-600">
          <X className="h-3.5 w-3.5" />
        </button>
      </span>
      <span className={`whitespace-nowrap text-[12px] ${soon ? 'font-medium text-amber-700' : 'text-zinc-500'}`}>
        Until {fmtDate(until)}{soon ? ` (${left} day${left === 1 ? '' : 's'})` : ''}
        {source && source !== 'paid' ? `, ${(SOURCE[source] || source).toLowerCase()}` : ''}
      </span>
    </div>
  );
}

function GrantModal({ email: initialEmail, catalog, req, toast, onClose, onSaved }) {
  const [email, setEmail]     = useState(initialEmail);
  const [product, setProduct] = useState('ss_adult');
  const [days, setDays]       = useState(365);
  const [errors, setErrors]   = useState({});
  const [saving, setSaving]   = useState(false);

  const options = [
    { group: 'Premium', items: [{ id: 'premium', label: 'Gospelar Premium', note: 'Removes ads only. It doesn’t open Sunday School or any book.' }] },
    {
      group: 'Sunday School',
      items: [
        ...catalog.classes.map((c) => ({ id: `ss_${c.id}`, label: `${c.label} class`, note: `Opens the ${c.label} age group only. Ads stay on.` })),
        { id: 'ss_all', label: 'All four age groups', note: 'Opens Children, Intermediate, Youth and Adult, each with its own end date. Ads stay on: this isn’t Premium.' },
      ],
    },
    { group: 'Books', items: catalog.books.map((b) => ({ id: `book_${b.id}`, label: b.label, note: `Opens ${b.label} only. Ads stay on.` })) },
  ];
  const chosen = options.flatMap((o) => o.items).find((i) => i.id === product);

  const submit = async (e) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    const n = parseInt(days, 10);
    const errs = {};
    if (!EMAIL.test(em)) errs.email = 'Enter an email address like name@example.com.';
    if (!n || n < 1 || n > 3650) errs.days = 'Enter a number of days from 1 to 3650.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const r = await req('/api/admin/grant-access', 'POST', { email: em, product, days: n, reference: `MANUAL_${Date.now()}` });
      const names = (r.granted || []).map((g) => g.label.replace('Sunday School — ', '')).join(', ');
      toast.success(`Gave ${em} ${names || chosen?.label} until ${fmtDate(r.expiry_date)}.`);
      onSaved();
    } catch (err) {
      toast.error(err.message || 'Access could not be given. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} size="md" title="Give access"
      sub="Free of charge, for staff, gifts or refunds. If they already have it, the days are added on."
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form="grant-form" disabled={saving} className="btn-primary">
            {saving ? 'Giving…' : `Give ${chosen?.label || 'access'}`}
          </button>
        </>
      )}>
      <form id="grant-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="g-email">Email</label>
          <input id="g-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com" autoComplete="off" spellCheck={false} {...(!initialEmail && { 'data-autofocus': true })}
            aria-invalid={!!errors.email} aria-describedby={errors.email ? 'g-email-err' : undefined} />
          {errors.email && <p id="g-email-err" className="mt-1.5 text-[12px] text-red-700">{errors.email}</p>}
        </div>
        <div>
          <label className="label" htmlFor="g-days">Days</label>
          <input id="g-days" type="number" inputMode="numeric" min="1" max="3650" className="input tabular" value={days} onChange={(e) => setDays(e.target.value)}
            aria-invalid={!!errors.days} aria-describedby={errors.days ? 'g-days-err' : undefined} />
          {errors.days && <p id="g-days-err" className="mt-1.5 text-[12px] text-red-700">{errors.days}</p>}
        </div>
        <div className="sm:col-span-3">
          <label className="label" htmlFor="g-product">What to give</label>
          <select id="g-product" className="input" value={product} onChange={(e) => setProduct(e.target.value)} aria-describedby="g-product-note"
            {...(initialEmail && { 'data-autofocus': true })}>
            {options.map((o) => (
              <optgroup key={o.group} label={o.group}>
                {o.items.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
              </optgroup>
            ))}
          </select>
          {chosen && (
            <p id="g-product-note" className={`mt-1.5 text-[12px] ${product === 'premium' ? 'font-medium text-brand-700' : 'text-zinc-500'}`}>{chosen.note}</p>
          )}
        </div>
      </form>
    </Modal>
  );
}
