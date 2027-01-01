import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, RefreshCcw, CreditCard, Search, X, Sparkles, GraduationCap, BookOpen, Gift } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import Modal from '../components/Modal.jsx';
import Badge from '../components/Badge.jsx';

// ─────────────────────────────────────────────────────────────────────────────
// Subscriptions. Three kinds of product, never mixed:
//   Premium           removes ads. Does NOT open Sunday School or books.
//   Sunday School     one age group at a time (Children, Intermediate, Youth, Adult)
//   Books             one book at a time (Prayer Bulletin, Teacher's Guide, …)
// plus the free trial month, which opens everything while it lasts.
// Each has its own end date. Backend: GET /api/admin/subscriptions,
// POST /api/admin/grant-access { product }, DELETE /api/revoke/:email?product=
// ─────────────────────────────────────────────────────────────────────────────

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const daysLeft = (d) => (d ? Math.ceil((new Date(d) - Date.now()) / 86400000) : null);

const SOURCE = {
  paid: 'Paid',
  bank_transfer: 'Bank transfer',
  granted: 'Given by admin',
  trial: 'Free trial',
  legacy: 'Old plan',
};

export default function Subscribers() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [data, setData]       = useState(null);     // { people, counts, catalog }
  const [missing, setMissing] = useState(false);    // server without /api/admin/subscriptions
  const [loading, setLoading] = useState(true);
  const [q, setQ]             = useState('');
  const [product, setProduct] = useState('all');    // all | premium | trial | ss_<g> | book_<id>
  const [grantFor, setGrantFor] = useState(null);   // { email? } when the grant window is open

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await req('/api/admin/subscriptions'));
      setMissing(false);
    } catch (e) {
      if (e.status === 404) setMissing(true);
      else toast.error(e.message || 'Could not load subscriptions.');
    } finally {
      setLoading(false);
    }
  }, [req, toast]);
  useEffect(() => { load(); }, [load]);

  const catalog = data?.catalog || { classes: [], books: [] };
  const counts  = data?.counts || { people: 0, premium: 0, trial: 0, classes: {}, books: {} };

  const chips = useMemo(() => [
    { id: 'all', label: 'Everyone', count: counts.people },
    { id: 'premium', label: 'Premium', count: counts.premium },
    { id: 'trial', label: 'Free trial', count: counts.trial },
    ...catalog.classes.map((c) => ({ id: `ss_${c.id}`, label: c.label, count: counts.classes?.[c.id] || 0, group: 'Sunday School' })),
    ...catalog.books.map((b) => ({ id: `book_${b.id}`, label: b.label, count: counts.books?.[b.id] || 0, group: 'Books' })),
  ], [catalog, counts]);

  const people = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.people || []).filter((p) => {
      if (term && !`${p.email} ${p.name || ''}`.toLowerCase().includes(term)) return false;
      if (product === 'premium') return !!p.premium;
      if (product === 'trial') return !!p.trial;
      if (product.startsWith('ss_')) return p.classes.some((c) => `ss_${c.group}` === product);
      if (product.startsWith('book_')) return p.books.some((b) => `book_${b.id}` === product);
      return true;
    });
  }, [data, q, product]);

  const classHolders = useMemo(() => (data?.people || []).filter((p) => p.classes.length).length, [data]);
  const bookHolders  = useMemo(() => (data?.people || []).filter((p) => p.books.length).length, [data]);

  const revoke = async (email, prod, label) => {
    const what = prod === 'everything' ? 'everything (Premium, free trial, every class and every book)' : label;
    if (!window.confirm(`Remove ${what} from ${email}?`)) return;
    try {
      await req(`/api/revoke/${encodeURIComponent(email)}?product=${encodeURIComponent(prod)}`, 'DELETE');
      toast.success(prod === 'everything' ? `Removed everything from ${email}.` : `Removed ${label} from ${email}.`);
      load();
    } catch (e) {
      toast.error(e.message || 'Could not remove it.');
    }
  };

  return (
    <div className="px-6 py-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Commerce</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Subscribers</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Premium, Sunday School classes and books are separate: each is bought, given and removed on its own, with
            its own end date. <b>Premium only removes ads.</b>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost" disabled={loading}>
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setGrantFor({})} className="btn-primary" disabled={missing}>
            <Plus className="h-4 w-4" /> Give access
          </button>
        </div>
      </div>

      {missing ? (
        <div className="card p-6 text-sm text-zinc-600">
          This page needs the latest server update. Deploy the backend, then refresh.
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="People" value={counts.people} />
            <Stat icon={Sparkles} label="Premium (no ads)" value={counts.premium} accent="text-violet-700" />
            <Stat icon={Gift} label="Free trial" value={counts.trial} accent="text-amber-700" />
            <Stat icon={GraduationCap} label="Sunday School" value={classHolders} accent="text-brand-700" />
            <Stat icon={BookOpen} label="Books" value={bookHolders} accent="text-emerald-700" />
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…"
                aria-label="Search subscribers"
                className="w-full rounded-lg ring-1 ring-zinc-200 bg-white pl-8 pr-3 py-2 text-sm placeholder:text-zinc-400 focus:ring-2 focus:ring-brand-600/40 focus:outline-none" />
            </div>
            <span className="ml-auto text-xs text-zinc-500">{people.length} of {counts.people}</span>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by product">
            {chips.map((c, i) => (
              <span key={c.id} className="contents">
                {c.group && chips[i - 1]?.group !== c.group && (
                  <span className="ml-2 mr-0.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">{c.group}</span>
                )}
                <button onClick={() => setProduct(c.id)} aria-pressed={product === c.id}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${
                    product === c.id ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-zinc-600 ring-zinc-200 hover:text-ink'}`}>
                  {c.label}
                  <span className={`rounded-full px-1.5 text-[10px] font-bold ${product === c.id ? 'bg-white/25 text-white' : 'bg-zinc-100 text-zinc-500'}`}>{c.count}</span>
                </button>
              </span>
            ))}
          </div>

          <div className="card overflow-hidden">
            {loading && !data ? (
              <div className="flex flex-col gap-2.5 p-6">
                {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-3 w-full animate-pulse rounded bg-zinc-100" />)}
              </div>
            ) : people.length === 0 ? (
              <div className="py-16 text-center">
                <CreditCard className="mx-auto h-8 w-8 text-zinc-300" />
                <div className="mt-3 text-sm font-semibold text-zinc-700">
                  {counts.people === 0 ? 'Nobody holds anything yet' : 'Nobody matches'}
                </div>
              </div>
            ) : (
              <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
                <table className="w-full text-sm">
                  <thead className="bg-zinc-25">
                    <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      <th className="px-4 py-2.5">Person</th>
                      <th className="px-4 py-2.5">Premium (no ads)</th>
                      <th className="px-4 py-2.5">Sunday School</th>
                      <th className="px-4 py-2.5">Books</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {people.map((p) => (
                      <tr key={p.email} className="align-top hover:bg-zinc-25">
                        <td className="px-4 py-3">
                          <div className="max-w-[12rem] truncate font-semibold text-ink" title={p.name || p.email}>{p.name || p.email}</div>
                          {p.name && <div className="max-w-[12rem] truncate text-xs text-zinc-500" title={p.email}>{p.email}</div>}
                          {p.next_end && (
                            <div className={`mt-1 text-[11px] ${daysLeft(p.next_end) <= 14 ? 'font-semibold text-amber-700' : 'text-zinc-400'}`}>
                              Next ends {fmtDate(p.next_end)} · {daysLeft(p.next_end)}d
                            </div>
                          )}
                          <div className="mt-1.5 flex items-center gap-3 text-xs font-semibold">
                            <button onClick={() => setGrantFor({ email: p.email })} aria-label={`Give ${p.email} access`}
                              className="inline-flex items-center gap-1 rounded text-brand-700 hover:underline">
                              <Plus className="h-3.5 w-3.5" /> Give more
                            </button>
                            <button onClick={() => revoke(p.email, 'everything')} aria-label={`Remove everything from ${p.email}`}
                              className="inline-flex items-center gap-1 rounded text-zinc-400 hover:text-red-600 hover:underline">
                              <Trash2 className="h-3.5 w-3.5" /> Remove all
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            {p.trial && (
                              <Product variant="amber" label="Free trial · everything" until={p.trial.until}
                                onRemove={() => revoke(p.email, 'trial', 'the free trial')} />
                            )}
                            {p.premium && (
                              <Product variant="violet" label="Premium" until={p.premium.until} source={p.premium.source}
                                onRemove={() => revoke(p.email, 'premium', 'Premium')} />
                            )}
                            {!p.trial && !p.premium && <span className="text-xs text-zinc-400">—</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            {p.classes.length ? p.classes.map((c) => (
                              <Product key={c.group} variant="blue" label={c.label} until={c.until} source={c.source}
                                onRemove={() => revoke(p.email, `ss_${c.group}`, `the ${c.label} class`)} />
                            )) : <span className="text-xs text-zinc-400">{p.trial ? 'Open during the trial' : '—'}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            {p.books.length ? p.books.map((b) => (
                              <Product key={b.id} variant="green" label={b.label} until={b.until} source={b.source}
                                onRemove={() => revoke(p.email, `book_${b.id}`, b.label)} />
                            )) : <span className="text-xs text-zinc-400">{p.trial ? 'Open during the trial' : '—'}</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {grantFor && (
        <GrantModal
          email={grantFor.email || ''}
          catalog={catalog}
          req={req}
          toast={toast}
          onClose={() => setGrantFor(null)}
          onSaved={() => { setGrantFor(null); load(); }}
        />
      )}
    </div>
  );
}

// One product a person holds: label, end date, where it came from, and ×.
function Product({ variant, label, until, source, onRemove }) {
  const left = daysLeft(until);
  return (
    <span className="inline-flex flex-col items-start">
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <Badge variant={variant}>
          {label}
          <span className="font-normal opacity-80">· {fmtDate(until)}{left != null && left <= 14 ? ` (${left}d)` : ''}</span>
        </Badge>
        <button onClick={onRemove} aria-label={`Remove ${label}`} title={`Remove ${label}`}
          className="rounded p-0.5 text-zinc-300 hover:bg-red-50 hover:text-red-600 focus-visible:text-red-600">
          <X className="h-3 w-3" />
        </button>
      </span>
      {source && source !== 'paid' && <span className="ml-0.5 text-[10px] leading-4 text-zinc-400">{SOURCE[source] || source}</span>}
    </span>
  );
}

function GrantModal({ email: initialEmail, catalog, req, toast, onClose, onSaved }) {
  const [email, setEmail]     = useState(initialEmail);
  const [product, setProduct] = useState('ss_adult');
  const [days, setDays]       = useState(365);
  const [saving, setSaving]   = useState(false);

  const options = [
    { group: 'Premium', items: [{ id: 'premium', label: 'Gospelar Premium', note: 'Removes ads only. It does not open Sunday School or any book.' }] },
    {
      group: 'Sunday School',
      items: [
        ...catalog.classes.map((c) => ({ id: `ss_${c.id}`, label: `${c.label} class`, note: `Opens the ${c.label} age group only. Ads stay on.` })),
        { id: 'ss_all', label: 'All four age groups', note: 'Opens Children, Intermediate, Youth and Adult, each with its own end date. Ads stay on; this is not Premium.' },
      ],
    },
    { group: 'Books', items: catalog.books.map((b) => ({ id: `book_${b.id}`, label: b.label, note: `Opens ${b.label} only. Ads stay on.` })) },
  ];
  const chosen = options.flatMap((o) => o.items).find((i) => i.id === product);

  const submit = async (e) => {
    e?.preventDefault();
    const em = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return toast.error('Enter a valid email.');
    const n = parseInt(days, 10);
    if (!n || n < 1 || n > 3650) return toast.error('Days must be between 1 and 3650.');
    setSaving(true);
    try {
      const r = await req('/api/admin/grant-access', 'POST', { email: em, product, days: n, reference: `MANUAL_${Date.now()}` });
      const names = (r.granted || []).map((g) => g.label.replace('Sunday School — ', '')).join(', ');
      toast.success(`Gave ${em}: ${names || chosen?.label} until ${fmtDate(r.expiry_date)}.`);
      onSaved();
    } catch (err) {
      toast.error(err.message || 'Could not give access.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Give access"
      sub="Free of charge (staff, gifts, refunds). If they already have it, the days are added on."
      size="md"
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form="grant-form" disabled={saving} className="btn-primary">
            {saving ? 'Giving…' : `Give ${chosen?.label || 'access'}`}
          </button>
        </>
      )}
    >
      <form id="grant-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="g-email">Email</label>
          <input id="g-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="user@example.com" autoFocus={!initialEmail} />
        </div>
        <div>
          <label className="label" htmlFor="g-days">Days</label>
          <input id="g-days" type="number" min="1" max="3650" className="input tabular" value={days} onChange={(e) => setDays(e.target.value)} />
        </div>
        <div className="sm:col-span-3">
          <label className="label" htmlFor="g-product">What to give</label>
          <select id="g-product" className="input" value={product} onChange={(e) => setProduct(e.target.value)} autoFocus={!!initialEmail}>
            {options.map((o) => (
              <optgroup key={o.group} label={o.group}>
                {o.items.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
              </optgroup>
            ))}
          </select>
          {chosen && (
            <p className={`mt-1.5 text-xs ${product === 'premium' ? 'font-medium text-violet-700' : 'text-zinc-500'}`}>{chosen.note}</p>
          )}
        </div>
      </form>
    </Modal>
  );
}

function Stat({ icon: Icon, label, value, accent = 'text-ink' }) {
  return (
    <div className="card p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
        {Icon && <Icon className="h-3.5 w-3.5" />}{label}
      </div>
      <div className={`mt-1 text-2xl font-bold tabular ${accent}`}>{value ?? 0}</div>
    </div>
  );
}
