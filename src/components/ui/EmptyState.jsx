// EmptyState — what this is, why it is empty, and how to start. Also used for
// errors (tone="error"), with a retry action.
import { AlertTriangle, Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title, description, action, tone, compact = false }) {
  const error = tone === 'error';
  const Glyph = error ? AlertTriangle : Icon;
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'px-4 py-8' : 'px-6 py-14'}`} role={error ? 'alert' : undefined}>
      <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg border ${error ? 'border-red-200 bg-red-50 text-red-600' : 'border-zinc-200 bg-zinc-50 text-zinc-500'}`}>
        <Glyph className="h-5 w-5" aria-hidden="true" />
      </div>
      {title && <h3 className="text-sm font-semibold text-ink">{title}</h3>}
      {description && <p className="mt-1 max-w-sm text-[13px] text-zinc-500">{description}</p>}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
