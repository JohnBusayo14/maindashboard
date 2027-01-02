import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useFocusTrap, useScrollLock } from './ui/focus.js';

// ─────────────────────────────────────────────────────────────────────────────
// Modal — for short, focused tasks (create, confirm, quick edit). Bigger edits
// belong on a page or in a Drawer (see DESIGN.md).
//
// Layout: header · body (scrolls) · footer (sticky). Esc or the backdrop
// closes it; focus stays inside while open and returns to the opener after.
// ─────────────────────────────────────────────────────────────────────────────
export default function Modal({ open, onClose, title, sub, children, size = 'md', footer }) {
  const ref = useRef(null);
  const titleId = useId();
  useFocusTrap(ref, open, onClose);
  useScrollLock(open);

  if (!open) return null;

  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', '2xl': 'max-w-6xl' };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-start justify-center bg-black/50 p-4 sm:items-center"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex w-full ${widths[size] || widths.md} max-h-[calc(100vh-2rem)] animate-pop-in flex-col overflow-hidden rounded-xl border border-zinc-200 bg-raised shadow-overlay focus:outline-none`}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold tracking-tight text-ink">{title}</h2>
            {sub && <p className="mt-0.5 text-[13px] text-zinc-500">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="btn-icon -mr-1.5 -mt-1">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-zinc-200 bg-surface px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
