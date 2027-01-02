import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';

// Toasts: short confirmations ("Book updated.") and errors. Announced to
// screen readers through a live region; errors stay a little longer.

const ToastCtx = createContext(null);

const VARIANTS = {
  success: { icon: CheckCircle2, tint: 'text-emerald-600', ms: 3500 },
  error:   { icon: XCircle,      tint: 'text-red-600',     ms: 6000 },
  info:    { icon: Info,         tint: 'text-brand-600',   ms: 3500 },
};

let id = 0;

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const remove = useCallback((tid) => {
    setItems((prev) => prev.filter((t) => t.id !== tid));
  }, []);

  const push = useCallback((variant, message) => {
    const tid = ++id;
    setItems((prev) => [...prev.slice(-3), { id: tid, variant, message }]);
    setTimeout(() => remove(tid), (VARIANTS[variant] || VARIANTS.info).ms);
  }, [remove]);

  const toast = useMemo(() => ({
    success: (m) => push('success', m),
    error:   (m) => push('error', m),
    info:    (m) => push('info', m),
  }), [push]);

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      {createPortal(
        <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
          {items.map((t) => {
            const v = VARIANTS[t.variant] || VARIANTS.info;
            const Icon = v.icon;
            return (
              <div
                key={t.id}
                role={t.variant === 'error' ? 'alert' : undefined}
                className="pointer-events-auto flex animate-pop-in items-start gap-2.5 rounded-lg border border-zinc-200 bg-raised px-3.5 py-3 text-ink shadow-overlay"
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${v.tint}`} aria-hidden="true" />
                <div className="min-w-0 flex-1 text-[13px] font-medium leading-snug">{t.message}</div>
                <button
                  type="button"
                  onClick={() => remove(t.id)}
                  aria-label="Dismiss"
                  className="-mr-1 -mt-0.5 rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
