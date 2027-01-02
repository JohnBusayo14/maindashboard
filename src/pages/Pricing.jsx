// pages/Pricing.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Money › Pricing: one settings card per price. Each Sunday School age group
// and each book has its own price; Premium only removes ads. Plan ids the
// dashboard doesn't know still get a card (a new book_* row on the server
// needs no dashboard change).
// Backend: GET /api/subscription/plans, PUT /api/admin/subscription/plans/:id
// { price_kobo ≥ 100, days 1–3650, price_usd_cents }. Without a dollar price
// of at least 50¢ the server refuses Stripe checkout for that plan.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Tags } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import SettingsCard from '../components/ui/SettingsCard.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { fmtDate } from '../components/ui/format.js';

const SS_NOTE = (g) => `Opens the ${g} age group in the app for the number of days below.`;
const PLAN_META = {
  all:             { label: 'Gospelar Premium', group: 'premium', sub: 'Only removes ads. It doesn’t open books or Sunday School: those are priced on their own below.' },
  ss_children:     { label: 'Children', group: 'ss', sub: SS_NOTE('Children') },
  ss_intermediate: { label: 'Intermediate', group: 'ss', sub: SS_NOTE('Intermediate') },
  ss_youth:        { label: 'Youth', group: 'ss', sub: SS_NOTE('Youth') },
  ss_adult:        { label: 'Adult', group: 'ss', sub: SS_NOTE('Adult') },
  book_victory_month_prayer: { label: 'Prayer Bulletin', group: 'books', sub: 'Opens the Prayer Bulletin in the app.' },
  book_teacher_manual:       { label: 'Teacher’s Guide', group: 'books', sub: 'Opens the Teacher’s Guide once it is released in the app.' },
  single: { label: 'Old single Sunday School price', group: 'other', sub: 'Used only for an age group that has no price of its own above.' },
};

// 'book_fasting_guide' → 'Fasting Guide'
function metaFor(id) {
  if (PLAN_META[id]) return PLAN_META[id];
  const isBook = id?.startsWith('book_');
  const pretty = String(id || '').replace(/^book_/, '').split('_').filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return isBook
    ? { label: pretty, group: 'books', sub: `Opens ${pretty} in the app.` }
    : { label: id, group: 'other', sub: 'A plan the dashboard doesn’t know by name.' };
}

const GROUPS = [
  { id: 'premium', title: 'Premium', description: null },
  { id: 'ss', title: 'Sunday School', description: 'Each age group is bought on its own.' },
  { id: 'books', title: 'Books', description: 'Each book is bought on its own.' },
  { id: 'other', title: 'Other plans', description: null },
];
const SS_ORDER = ['ss_children', 'ss_intermediate', 'ss_youth', 'ss_adult'];

export default function Pricing() {
  const { api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();

  const [plans, setPlans]     = useState(null);
  const [error, setError]     = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await req('/api/subscription/plans');
      const map  = {};
      // The server returns an array; older servers returned { id: plan } maps.
      if (Array.isArray(data)) data.forEach((p) => { map[p.id || p.plan_id || p.plan] = p; });
      else Object.assign(map, data);
      setPlans(map);
    } catch (e) {
      setError(e.message || 'Check the connection and try again.');
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const grouped = useMemo(() => {
    const ids = Object.keys(plans || {});
    const by = { premium: [], ss: [], books: [], other: [] };
    ids.forEach((id) => by[metaFor(id).group].push(id));
    by.ss.sort((a, b) => SS_ORDER.indexOf(a) - SS_ORDER.indexOf(b));
    by.books.sort((a, b) => metaFor(a).label.localeCompare(metaFor(b).label));
    by.other.sort();
    return by;
  }, [plans]);

  return (
    <Page>
      <PageHeader title="Pricing"
        description={<>What each thing costs on the app’s payment screen, and how long it lasts. Naira prices are charged by Paystack, Flutterwave and bank transfer; the dollar price is for Stripe card payments from outside Nigeria, and Stripe isn’t offered without one. Changes apply to the next payment: people who already paid keep their end date.</>} />

      {error ? (
        <EmptyState tone="error" title="Prices could not be loaded" description={error}
          action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
      ) : !plans ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Loading prices">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-64 animate-pulse rounded-lg border border-zinc-200 bg-surface" />)}
        </div>
      ) : Object.keys(plans).length === 0 ? (
        <EmptyState icon={Tags} title="No prices yet" description="The server adds the default prices the first time it starts. Reload the page in a minute."
          action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Reload</button>} />
      ) : (
        <div className="space-y-10">
          {GROUPS.filter((g) => grouped[g.id].length).map((g) => (
            <section key={g.id} aria-labelledby={`pricing-${g.id}`}>
              <div className="mb-3">
                <h2 id={`pricing-${g.id}`} className="text-base font-semibold tracking-tight text-ink">{g.title}</h2>
                {g.description && <p className="mt-0.5 text-[13px] text-zinc-500">{g.description}</p>}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {grouped[g.id].map((id) => (
                  <PlanCard key={id} id={id} plan={plans[id] || {}} req={req} toast={toast}
                    onSaved={(p) => setPlans((cur) => ({ ...cur, [id]: { ...cur[id], ...p } }))} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}

const fromPlan = (p) => ({
  naira: p?.price_kobo != null ? String(Math.round(p.price_kobo / 100)) : '',
  days:  p?.days != null ? String(p.days) : '',
  usd:   p?.price_usd_cents > 0 ? (p.price_usd_cents / 100).toFixed(2) : '',
});

function PlanCard({ id, plan, req, toast, onSaved }) {
  const meta = metaFor(id);
  const [form, setForm]     = useState(() => fromPlan(plan));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const saved = fromPlan(plan);
  useEffect(() => { setForm(fromPlan(plan)); }, [plan.price_kobo, plan.price_usd_cents, plan.days]);  // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = form.naira !== saved.naira || form.days !== saved.days || form.usd !== saved.usd;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e?.preventDefault();
    const n = parseInt(form.naira, 10);
    const d = parseInt(form.days, 10);
    const usdCents = form.usd.trim() === '' ? 0 : Math.round(parseFloat(form.usd) * 100);
    const errs = {};
    if (!n || n < 100) errs.naira = 'Enter a price of at least ₦100.';
    if (!d || d < 1 || d > 3650) errs.days = 'Enter a number of days from 1 to 3650.';
    if (form.usd.trim() !== '' && (!Number.isFinite(usdCents) || (usdCents !== 0 && usdCents < 50))) errs.usd = 'Enter at least $0.50 (Stripe’s minimum), or leave it empty.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const p = await req(`/api/admin/subscription/plans/${id}`, 'PUT', {
        price_kobo: n * 100,
        days: d,
        price_usd_cents: usdCents,   // 0 = no Stripe checkout for this plan
      });
      toast.success(`${meta.label} price saved.`);
      onSaved(p || { price_kobo: n * 100, days: d, price_usd_cents: usdCents });
    } catch (err) {
      toast.error(err.message || 'The price could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const uid = `plan-${id}`;
  const input = (k, label, props, hint) => (
    <div>
      <label htmlFor={`${uid}-${k}`} className="label">{label}</label>
      <input id={`${uid}-${k}`} className="input tabular" value={form[k]} onChange={set(k)} type="number" inputMode="decimal"
        min={props.min} step={props.step} max={props.max} placeholder={props.placeholder}
        aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${uid}-${k}-err` : hint ? `${uid}-${k}-hint` : undefined} />
      {errors[k]
        ? <p id={`${uid}-${k}-err`} className="mt-1.5 text-[12px] text-red-700">{errors[k]}</p>
        : hint && <p id={`${uid}-${k}-hint`} className="mt-1.5 text-[12px] text-zinc-500">{hint}</p>}
    </div>
  );

  return (
    <SettingsCard id={uid} title={meta.label} description={meta.sub}
      dirty={dirty} saving={saving} onSave={save} saveLabel="Save price"
      footerNote={<span><span className="font-mono text-[12px]">{id}</span>{plan.updated_at ? `, changed ${fmtDate(plan.updated_at)}` : ''}</span>}>
      <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-3">
        {input('naira', 'Price (₦)', { min: 100, step: 50 })}
        {input('days', 'Lasts (days)', { min: 1, max: 3650, step: 1 })}
        {input('usd', 'Price ($), optional', { min: 0, step: 0.5, placeholder: 'None' })}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </SettingsCard>
  );
}
