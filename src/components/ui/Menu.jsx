// Menu — a dropdown of actions (profile menu, row "…" menus, the server
// switcher). Arrow keys move, Enter picks, Esc closes and returns focus to the
// button, a click outside closes.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

const MenuCtx = createContext({ close: () => {} });
const ITEMS = '[role=menuitem]:not([aria-disabled=true]),[role=menuitemradio]:not([aria-disabled=true]),[role=menuitemcheckbox]';

export default function Menu({ trigger, children, align = 'end', side = 'bottom', width = 'w-56', label }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const list = useRef(null);
  const btn = useRef(null);
  const id = useId();

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btn.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    const t = setTimeout(() => list.current?.querySelector(ITEMS)?.focus(), 0);
    return () => { document.removeEventListener('mousedown', onDown); clearTimeout(t); };
  }, [open]);

  const onKeyDown = (e) => {
    const items = [...(list.current?.querySelectorAll(ITEMS) || [])];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') setOpen(false);
  };

  const triggerProps = {
    ref: btn,
    type: 'button',
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': open ? id : undefined,
    onClick: () => setOpen((o) => !o),
    onKeyDown: (e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } },
  };

  const pos = `${side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${align === 'start' ? 'left-0' : 'right-0'}`;

  return (
    <div ref={wrap} className="relative inline-flex">
      {trigger(triggerProps, open)}
      {open && (
        <MenuCtx.Provider value={{ close }}>
          <div
            ref={list}
            id={id}
            role="menu"
            aria-label={label}
            onKeyDown={onKeyDown}
            className={`absolute z-50 ${pos} ${width} animate-pop-in overflow-hidden rounded-lg border border-zinc-200 bg-raised p-1 shadow-overlay`}
          >
            {children}
          </div>
        </MenuCtx.Provider>
      )}
    </div>
  );
}

const itemClass = 'flex w-full cursor-pointer select-none items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] text-zinc-700 outline-none hover:bg-zinc-100 hover:text-ink focus:bg-zinc-100 focus:text-ink aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

export function MenuItem({ icon: Icon, children, onSelect, to, danger, disabled, hint }) {
  const { close } = useContext(MenuCtx);
  const cls = itemClass + (danger ? ' text-red-600 hover:text-red-700 focus:text-red-700' : '');
  const body = (
    <>
      {Icon && <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint && <span className="shrink-0 text-[11px] text-zinc-500">{hint}</span>}
    </>
  );
  if (to) {
    return <Link to={to} role="menuitem" tabIndex={-1} className={cls} onClick={() => close(false)}>{body}</Link>;
  }
  return (
    <div
      role="menuitem"
      tabIndex={-1}
      aria-disabled={disabled || undefined}
      className={cls}
      onClick={() => { if (disabled) return; close(); onSelect?.(); }}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !disabled) { e.preventDefault(); close(); onSelect?.(); } }}
    >
      {body}
    </div>
  );
}

/** One choice of several (e.g. Light / Dark / System). */
export function MenuRadio({ checked, children, onSelect, icon: Icon }) {
  const { close } = useContext(MenuCtx);
  const pick = () => { close(); onSelect?.(); };
  return (
    <div
      role="menuitemradio"
      aria-checked={!!checked}
      tabIndex={-1}
      className={itemClass}
      onClick={pick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />}
      <span className="flex-1">{children}</span>
      {checked && <Check className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />}
    </div>
  );
}

export const MenuLabel = ({ children }) => (
  <div className="px-2 pb-1 pt-1.5 text-[12px] font-medium text-zinc-500">{children}</div>
);
export const MenuSeparator = () => <div role="separator" className="-mx-1 my-1 h-px bg-zinc-200" />;
