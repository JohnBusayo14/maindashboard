// StatusBadge — one look for every state in the console. The colour always
// comes with a word (and a dot), never colour alone.
const TONES = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger:  'bg-red-50 text-red-700 border-red-200',
  info:    'bg-brand-50 text-brand-700 border-brand-200',
  neutral: 'bg-zinc-100 text-zinc-600 border-zinc-200',
};
const DOTS = {
  success: 'bg-emerald-500', warning: 'bg-amber-500', danger: 'bg-red-500', info: 'bg-brand-500', neutral: 'bg-zinc-400',
};

// Common words → tone, so callers can pass the server's status as-is.
const WORDS = {
  active: 'success', live: 'success', approved: 'success', published: 'success', paid: 'success', shown: 'success', ok: 'success',
  pending: 'warning', submitted: 'warning', awaiting_transfer: 'warning', processing: 'warning', expiring: 'warning', trial: 'info',
  rejected: 'danger', failed: 'danger', error: 'danger', expired: 'danger', revoked: 'danger', down: 'danger',
  draft: 'neutral', hidden: 'neutral', inactive: 'neutral', archived: 'neutral', off: 'neutral',
};

export function toneFor(status) {
  return WORDS[String(status || '').toLowerCase()] || 'neutral';
}

export default function StatusBadge({ status, tone, children, dot = true, className = '' }) {
  const t = tone || toneFor(status);
  const text = children ?? String(status || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[12px] font-medium leading-4 ${TONES[t]} ${className}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOTS[t]}`} aria-hidden="true" />}
      {text}
    </span>
  );
}
