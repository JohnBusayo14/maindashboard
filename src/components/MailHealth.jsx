// MailHealth — is the approval / rejection email going to arrive? Probes
// GET /api/admin/mail-test (Resend key, sender, domain status) and sends a
// test with POST /api/admin/mail-test. MailStatusLine is the one-line version
// for pages that send email (Approvals); MailPanel is the full panel.
import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, RefreshCcw, Send } from 'lucide-react';
import Modal from './Modal.jsx';
import StatusBadge from './ui/StatusBadge.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function useMailProbe(req) {
  const [probe, setProbe] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try { setProbe(await req('/api/admin/mail-test')); }
    catch (e) { setProbe({ ok: false, error: e.message || 'The mail check could not be reached.' }); }
    finally { setLoading(false); }
  }, [req]);
  useEffect(() => { load(); }, [load]);
  return { probe, loading, load };
}

const stateOf = (probe, loading) => {
  if (loading) return { tone: 'neutral', label: 'Checking', text: 'Checking the email setup…' };
  if (!probe?.ok) return { tone: 'danger', label: 'Check failed', text: probe?.error || 'The mail check could not be reached.' };
  if (probe.ready) return { tone: 'success', label: 'Ready', text: `Emails are sent from ${probe.from_address}.` };
  return { tone: 'warning', label: 'Needs attention', text: probe.hints?.[0] || 'The email setup is incomplete.' };
};

/** One line: the state, and a Details button that opens the full panel. */
export function MailStatusLine({ req, toast, what = 'Emails' }) {
  const mail = useMailProbe(req);
  const [open, setOpen] = useState(false);
  const s = stateOf(mail.probe, mail.loading);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-zinc-200 px-3 py-2 text-[13px]">
      <Mail className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
      <span className="font-medium text-ink">{what}</span>
      <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
      <span className="min-w-0 flex-1 truncate text-zinc-500">{s.text}</span>
      <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(true)}>Details</button>
      {open && (
        <Modal open onClose={() => setOpen(false)} size="lg" title="Email setup" sub="Approval and rejection emails go out through Resend."
          footer={<><Link to="/settings/email" className="btn-ghost">Open email settings</Link><button type="button" className="btn-primary" onClick={() => setOpen(false)}>Done</button></>}>
          <MailPanel mail={mail} req={req} toast={toast} />
        </Modal>
      )}
    </div>
  );
}

/** Diagnostics, hints and a test send. */
export function MailPanel({ mail, req, toast }) {
  const { probe, loading, load } = mail;
  const uid = useId();
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [last, setLast] = useState(null);
  const s = stateOf(probe, loading);
  // The first hint is already the status line.
  const extra = (probe?.hints || []).filter((h) => h !== s.text);

  const send = async (e) => {
    e.preventDefault();
    const recipient = to.trim();
    if (!EMAIL.test(recipient)) { setError('Enter an email address like you@example.com.'); return; }
    setSending(true);
    try {
      const d = await req('/api/admin/mail-test', 'POST', { to: recipient });
      setLast({ ...d, to: recipient });
      if (d.ok) toast.success(`Test email sent to ${recipient}.`);
      else toast.error(d.error || 'Resend refused the test email.');
    } catch (err) {
      setLast({ ok: false, error: err.message, to: recipient });
      toast.error(err.message || 'The test email could not be sent.');
    } finally { setSending(false); }
  };

  const domain = probe?.domain_status;
  const domainText = domain?.restricted ? 'Send-only key (can’t list domains)'
    : (domain?.domains || []).length ? (domain.domains.find((d) => d.name === probe.from_domain)?.status || 'Not found in Resend')
    : (domain?.error || 'No domains set up');
  const domainOk = domain?.restricted || (domain?.domains || []).find((d) => d.name === probe?.from_domain)?.status === 'verified';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
          <span className="text-zinc-600">{s.text}</span>
        </div>
        <button type="button" className="btn-ghost btn-sm shrink-0" onClick={load} disabled={loading}>
          <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Check again
        </button>
      </div>

      {probe?.ok && (
        <dl className="grid grid-cols-1 gap-x-4 gap-y-3 rounded-lg border border-zinc-200 p-3 text-[13px] sm:grid-cols-2">
          <Diag label="API key" value={probe.resend_configured ? probe.api_key_prefix : 'Missing'} ok={probe.resend_configured} mono />
          <Diag label="Sender (MAIL_FROM)" value={probe.mail_from} ok={!probe.sandbox} mono />
          <Diag label="Sender domain" value={probe.from_domain || 'None'} ok={!probe.sandbox} mono />
          <Diag label="Domain status" value={domainText} ok={domainOk} />
        </dl>
      )}

      {!!extra.length && (
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-zinc-700">
          {extra.map((h, i) => <li key={i}>{h}</li>)}
        </ul>
      )}

      <form onSubmit={send} noValidate>
        <label htmlFor={`${uid}-to`} className="label">Send a test email</label>
        <div className="flex flex-wrap gap-2">
          <input id={`${uid}-to`} type="email" className={`input min-w-[220px] flex-1 ${error ? 'border-red-400' : ''}`} value={to}
            onChange={(e) => { setTo(e.target.value); setError(''); }} placeholder="you@example.com" spellCheck={false} autoComplete="off"
            aria-invalid={!!error || undefined} aria-describedby={`${uid}-hint`} />
          <button type="submit" className="btn-primary" disabled={sending}><Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send test'}</button>
        </div>
        {error ? <p id={`${uid}-hint`} className="mt-1.5 text-[12px] text-red-600" role="alert">{error}</p>
          : <p id={`${uid}-hint`} className="mt-1.5 text-[12px] text-zinc-500">
              {probe?.sandbox ? 'The sandbox sender only delivers to the address that owns the Resend account.' : 'Check the inbox, and the spam folder, a minute later.'}
            </p>}
        {last && (
          <p className={`mt-2 text-[13px] ${last.ok ? 'text-emerald-700' : 'text-red-600'}`} role="status">
            {last.ok ? <>Sent to {last.to}. Resend ID <span className="font-mono">{last.id}</span>.</> : <>Not sent to {last.to}: {String(last.error || 'unknown error').replace(/\.+$/, '')}.</>}
          </p>
        )}
      </form>
    </div>
  );
}

function Diag({ label, value, ok, mono }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-zinc-500">{label}</dt>
      <dd className={`mt-0.5 flex items-center gap-1.5 truncate font-medium ${ok ? 'text-ink' : 'text-amber-700'} ${mono ? 'font-mono text-[12px]' : ''}`}>
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden="true" />
        <span className="truncate">{String(value ?? '')}</span>
        <span className="sr-only">{ok ? '(fine)' : '(needs attention)'}</span>
      </dd>
    </div>
  );
}
