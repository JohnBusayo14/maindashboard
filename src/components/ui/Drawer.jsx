// Drawer — a side sheet for viewing or editing one record without leaving the
// list behind it. Full width on phones. Esc or the backdrop closes it.
import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useFocusTrap, useScrollLock } from './focus.js';

const WIDTHS = { md: 'sm:max-w-md', lg: 'sm:max-w-xl', xl: 'sm:max-w-3xl', '2xl': 'sm:max-w-5xl' };

export default function Drawer({ open, onClose, title, sub, children, footer, width = 'lg', headerExtra }) {
  const ref = useRef(null);
  const titleId = useId();
  useFocusTrap(ref, open, onClose);
  useScrollLock(open);
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in justify-end bg-black/40"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        className={`flex h-full w-full ${WIDTHS[width] || WIDTHS.lg} animate-slide-in-right flex-col border-l border-zinc-200 bg-raised shadow-overlay focus:outline-none`}>
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-base font-semibold tracking-tight text-ink">{title}</h2>
            {sub && <p className="mt-0.5 text-[13px] text-zinc-500">{sub}</p>}
          </div>
          <div className="flex items-center gap-1">
            {headerExtra}
            <button type="button" onClick={onClose} aria-label="Close" className="btn-icon -mr-1.5"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-zinc-200 bg-surface px-5 py-3">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
