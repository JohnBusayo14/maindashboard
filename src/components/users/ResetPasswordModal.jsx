// ResetPasswordModal — the admin side of the app's "Forgot password? Contact
// your administrator". Generates or takes a password, optionally makes it
// expire in 72 hours and emails it, then shows it once with a message to send.
// Backend: POST /api/admin/accounts/:id/reset-password (routes/accounts.js).
import { useEffect, useId, useState } from 'react';
import { Check as CheckIcon, Copy, KeyRound, ShieldAlert } from 'lucide-react';
import Modal from '../Modal.jsx';
import CopyField from '../ui/CopyField.jsx';
import { fmtDateTime } from '../ui/format.js';

export default function ResetPasswordModal({ account, req, toast, onClose, onDone }) {
  const [mode, setMode]           = useState('generate');
  const [password, setPassword]   = useState('');
  const [temporary, setTemporary] = useState(true);
  const [emailUser, setEmailUser] = useState(false);
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState('');
  const [result, setResult]       = useState(null);
  const uid = useId();
  const name = account.name || account.display_name || account.email;

  const submit = async (e) => {
    e?.preventDefault();
    if (mode === 'type' && password.length < 8) { setError('Use at least 8 characters.'); return; }
    setSaving(true);
    try {
      const r = await req(`/api/admin/accounts/${account.id}/reset-password`, 'POST', {
        password: mode === 'type' ? password : undefined,
        temporary,
        email_user: emailUser,
      });
      setResult(r);
      if (r.email_error) toast.error(r.email_error);
      else toast.success(`Password reset for ${account.email}.`);
      onDone?.();
    } catch (err) {
      toast.error(err.message || 'The password could not be reset.');
    } finally {
      setSaving(false);
    }
  };

  if (result) {
    const message =
      `Hello${name && name !== account.email ? ` ${name}` : ''}, your Gospelar password has been reset.\n\n` +
      `Email: ${result.email}\nPassword: ${result.password}\n\n` +
      'Sign in to the Gospelar app, then tap the Settings (gear) icon in the Library and choose ' +
      '"Change Password" to set your own.' +
      (result.expires_at ? `\n\nThis password stops working on ${fmtDateTime(result.expires_at)} if it isn't changed.` : '');
    return (
      <Modal open onClose={onClose} title="Password reset" sub={account.email} size="md"
        footer={<button type="button" onClick={onClose} className="btn-primary" data-autofocus>Done</button>}>
        <div className="flex flex-col gap-5">
          <div>
            <div className="label">New password</div>
            <CopyField label="New password" value={result.password} />
            <p className="mt-1.5 text-[12px] text-zinc-500">Shown only once. It isn’t stored anywhere you can look it up later.</p>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-600">
            {result.expires_at && <li>Works until <span className="font-medium text-ink">{fmtDateTime(result.expires_at)}</span> unless the user changes it.</li>}
            <li>Signed out on {result.signed_out_devices} device{result.signed_out_devices === 1 ? '' : 's'}.</li>
            {result.emailed && <li>Emailed to <span className="font-medium text-ink">{result.email}</span>.</li>}
            {result.email_error && <li className="text-red-600">{result.email_error}</li>}
          </ul>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="label mb-0">Message to send on WhatsApp or SMS</span>
              <CopyButton text={message} label="Copy message" />
            </div>
            <pre className="whitespace-pre-wrap rounded-md border border-zinc-200 bg-zinc-50 p-3 font-sans text-[13px] text-zinc-700">{message}</pre>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open onClose={onClose} title="Reset password" sub={name !== account.email ? `${name}, ${account.email}` : account.email} size="md"
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" form={`${uid}-form`} disabled={saving} className="btn-primary">
            <KeyRound className="h-4 w-4" /> {saving ? 'Resetting…' : 'Reset password'}
          </button>
        </>
      )}>
      <form id={`${uid}-form`} onSubmit={submit} className="flex flex-col gap-5">
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Make sure you’re talking to the real account owner. Their current password stops working and they’re signed out on every device.</span>
        </div>

        <fieldset>
          <legend className="label">New password</legend>
          <div className="flex flex-col gap-2">
            <Choice name={`${uid}-mode`} checked={mode === 'generate'} onChange={() => { setMode('generate'); setError(''); }}
              title="Generate one (recommended)" sub="Easy to read out or type, for example Grace-4821-Olive." />
            <Choice name={`${uid}-mode`} checked={mode === 'type'} onChange={() => setMode('type')}
              title="Type one" sub="At least 8 characters." />
          </div>
          {mode === 'type' && (
            <div className="mt-2">
              <label htmlFor={`${uid}-pw`} className="sr-only">Password to set</label>
              <input id={`${uid}-pw`} className={`input font-mono ${error ? 'border-red-400' : ''}`} value={password} autoComplete="off" spellCheck={false}
                onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder="New password" aria-invalid={!!error || undefined}
                aria-describedby={error ? `${uid}-pw-err` : undefined} autoFocus />
              {error && <p id={`${uid}-pw-err`} className="mt-1.5 text-[12px] text-red-600" role="alert">{error}</p>}
            </div>
          )}
        </fieldset>

        <div className="flex flex-col gap-3">
          <Check checked={temporary} onChange={setTemporary} title="Must be changed within 72 hours"
            sub="After that it stops working, so a password shared over chat doesn’t stay valid." />
          <Check checked={emailUser} onChange={setEmailUser} title={`Also email it to ${account.email}`}
            sub="Only if they can still open that mailbox." />
        </div>
      </form>
    </Modal>
  );
}

function Choice({ name, checked, onChange, title, sub }) {
  return (
    <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors ${
      checked ? 'border-brand-300 bg-brand-50' : 'border-zinc-200 hover:bg-zinc-50'}`}>
      <input type="radio" name={name} className="mt-0.5 h-4 w-4 accent-brand-600" checked={checked} onChange={onChange} />
      <span>
        <span className="font-medium text-ink">{title}</span>
        <span className="block text-[12px] text-zinc-500">{sub}</span>
      </span>
    </label>
  );
}

function Check({ checked, onChange, title, sub }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-brand-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-medium text-ink">{title}</span>
        <span className="block text-[12px] text-zinc-500">{sub}</span>
      </span>
    </label>
  );
}

function CopyButton({ text, label }) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return undefined; const t = setTimeout(() => setDone(false), 1600); return () => clearTimeout(t); }, [done]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      // Clipboard blocked (http, old browser): fall back to a hidden textarea.
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } finally { ta.remove(); }
    }
    setDone(true);
  };
  return (
    <button type="button" onClick={copy} className="btn-ghost btn-sm">
      {done ? <CheckIcon className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      <span aria-live="polite">{done ? 'Copied' : label}</span>
    </button>
  );
}
