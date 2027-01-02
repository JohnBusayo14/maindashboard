// components/payments/BankAccount.jsx
// The account app users send bank transfers to. Stored on the server in
// app_settings('bank_transfer'); the app only offers bank transfer when it is
// switched on AND has an account number. notify_email gets an alert each time
// someone taps "I've made the transfer".
// Backend: PUT /api/admin/bank-transfer-settings (the GET comes with the list).
import { useState } from 'react';
import { Landmark } from 'lucide-react';
import Sheet from '../ui/Sheet.jsx';
import { SwitchRow } from '../ui/Switch.jsx';
import { useConfirm } from '../ui/ConfirmDialog.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const pick = (s) => ({
  enabled: !!s?.enabled,
  bank_name: s?.bank_name || '',
  account_number: s?.account_number || '',
  account_name: s?.account_name || '',
  notify_email: s?.notify_email || '',
});

/** One line above the transfers table: where the money goes, and an Edit button. */
export function BankAccountLine({ settings, onEdit }) {
  if (!settings) return null;
  const live = settings.enabled && settings.account_number;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-zinc-200 px-3 py-2 text-[13px]">
      <Landmark className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
      <span className="font-medium text-ink">Receiving account</span>
      <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${live ? 'text-emerald-700' : 'text-zinc-500'}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-emerald-500' : 'bg-zinc-400'}`} aria-hidden="true" />
        {live ? 'Offered in the app' : 'Not offered in the app'}
      </span>
      <span className="min-w-0 basis-full truncate text-zinc-500 sm:basis-auto sm:flex-1">
        {settings.account_number
          ? <>{settings.bank_name || 'Bank'} <span className="font-mono tabular text-zinc-700">{settings.account_number}</span>{settings.account_name ? `, ${settings.account_name}` : ''}</>
          : 'No account number yet'}
      </span>
      <button type="button" className="btn-ghost btn-sm" onClick={onEdit}>Edit account</button>
    </div>
  );
}

export function BankAccountSheet({ settings, req, toast, onClose, onSaved }) {
  const confirm = useConfirm();
  const [draft, setDraft]   = useState(() => pick(settings));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(pick(settings));
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const close = async () => {
    if (dirty && !(await confirm({ title: 'Discard your changes?', message: 'The account details you changed aren’t saved.', confirmLabel: 'Discard', cancelLabel: 'Keep editing' }))) return;
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    const number = draft.account_number.replace(/\s+/g, '');
    const errs = {};
    if (number && !/^\d{10}$/.test(number)) errs.account_number = 'Enter the 10-digit account number.';
    if (draft.enabled && !number) errs.account_number = 'Add an account number before offering bank transfer.';
    if (draft.notify_email.trim() && !EMAIL.test(draft.notify_email.trim())) errs.notify_email = 'Enter an email address like name@example.com, or leave it empty.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      // The server only accepts a 10-digit number, so an empty one is left out.
      const body = { ...draft, account_number: number || undefined, notify_email: draft.notify_email.trim() };
      const s = await req('/api/admin/bank-transfer-settings', 'PUT', body);
      toast.success('Receiving account saved.');
      onSaved(s);
    } catch (err) {
      toast.error(err.message || 'The account could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const field = (k, label, props = {}, hint) => (
    <div>
      <label htmlFor={`ba-${k}`} className="label">{label}</label>
      <input id={`ba-${k}`} className="input" value={draft[k]} onChange={set(k)} {...props}
        aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `ba-${k}-err` : hint ? `ba-${k}-hint` : undefined} />
      {errors[k]
        ? <p id={`ba-${k}-err`} className="mt-1.5 text-[12px] text-red-700">{errors[k]}</p>
        : hint && <p id={`ba-${k}-hint`} className="mt-1.5 text-[12px] text-zinc-500">{hint}</p>}
    </div>
  );

  return (
    <Sheet open onClose={close} size="md" title="Receiving account"
      sub="App users who pay by bank transfer see these details and send the money here."
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={close}>Cancel</button>
          <button type="submit" form="bank-account-form" className="btn-primary" disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save account'}</button>
        </>
      )}>
      <form id="bank-account-form" onSubmit={submit} noValidate className="space-y-4">
        <SwitchRow id="ba-enabled" label="Offer bank transfer in the app" on={draft.enabled}
          onChange={(v) => setDraft((d) => ({ ...d, enabled: v }))}>
          Only shown when there is an account number. Card payments aren’t affected.
        </SwitchRow>
        {field('bank_name', 'Bank', { placeholder: 'For example: GTBank', autoComplete: 'off' })}
        {field('account_number', 'Account number', { inputMode: 'numeric', autoComplete: 'off', spellCheck: false, className: 'input font-mono tabular', placeholder: '0123456789' })}
        {field('account_name', 'Account name', { autoComplete: 'off' }, 'As the bank shows it, so people can check before they send.')}
        {field('notify_email', 'Alert me at (optional)', { type: 'email', autoComplete: 'off', spellCheck: false, placeholder: 'name@example.com' }, 'Gets an email each time someone says they’ve made a transfer.')}
      </form>
    </Sheet>
  );
}
