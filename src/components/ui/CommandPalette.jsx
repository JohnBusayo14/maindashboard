// CommandPalette — Ctrl/⌘ K. Jump to any page or book, or run a quick action.
// Arrow keys move, Enter opens, Esc closes.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { BookMarked, CornerDownLeft, LogOut, Monitor, Moon, Plus, Search, Send, Sun, UserSearch, Building2, KeyRound } from 'lucide-react';
import { flatPages } from '../../nav.js';
import { setTheme } from '../../theme.js';
import { useFocusTrap, useScrollLock } from './focus.js';

export default function CommandPalette({ open, onClose, books = [], signOut }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const ref = useRef(null);
  const listRef = useRef(null);
  useFocusTrap(ref, open, onClose);
  useScrollLock(open);
  useEffect(() => { if (open) { setQ(''); setI(0); } }, [open]);

  const items = useMemo(() => {
    const go = (to) => () => nav(to);
    const pages = flatPages().map((p) => ({
      id: `page:${p.to}`, group: 'Pages', label: p.parent && p.parent !== p.label ? `${p.parent} › ${p.label}` : p.label,
      sub: p.group, icon: p.icon, run: go(p.to), keywords: `${p.label} ${p.parent || ''} ${p.group || ''}`,
    }));
    const bookItems = books.filter((b) => Number.isFinite(b.id)).map((b) => ({
      id: `book:${b.id}`, group: 'Books', label: b.title, sub: b.available === false ? 'Hidden from the app' : 'Shown in the app',
      icon: BookMarked, run: go(`/library/${b.id}`), keywords: `${b.title} ${b.slug} book`,
    }));
    const actions = [
      { id: 'a:book',   label: 'Create a book',        icon: Plus,      run: go('/library?new=1'),  keywords: 'new add book library' },
      { id: 'a:notify', label: 'Send a notification',  icon: Send,      run: go('/notifications?new=1'),keywords: 'push message announce' },
      { id: 'a:grant',  label: 'Grant access',         icon: KeyRound,  run: go('/subscribers'),     keywords: 'subscription give premium unlock' },
      { id: 'a:church', label: 'Add a church',         icon: Building2, run: go('/churches'),        keywords: 'new church create' },
      { id: 'a:light',  label: 'Switch to light theme', icon: Sun,      run: () => setTheme('light'),  keywords: 'theme appearance' },
      { id: 'a:dark',   label: 'Switch to dark theme',  icon: Moon,     run: () => setTheme('dark'),   keywords: 'theme appearance night' },
      { id: 'a:system', label: 'Use the system theme',  icon: Monitor,  run: () => setTheme('system'), keywords: 'theme appearance auto' },
      { id: 'a:out',    label: 'Sign out',              icon: LogOut,   run: signOut,                  keywords: 'log out exit' },
    ].map((a) => ({ ...a, group: 'Actions' }));
    return [...pages, ...bookItems, ...actions];
  }, [books, nav, signOut]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = items;
    if (term) {
      list = items
        .map((it) => {
          const hay = `${it.label} ${it.keywords || ''}`.toLowerCase();
          const rank = it.label.toLowerCase().startsWith(term) ? 0 : hay.includes(term) ? 1
            : term.split(/\s+/).every((w) => hay.includes(w)) ? 2 : -1;
          return { it, rank };
        })
        .filter((x) => x.rank >= 0)
        .sort((a, b) => a.rank - b.rank)
        .map((x) => x.it);
      list = [...list, { id: 'a:users', group: 'Actions', label: `Search users for “${q.trim()}”`, icon: UserSearch, run: () => nav(`/users?q=${encodeURIComponent(q.trim())}`) }];
    } else {
      list = [...items.filter((x) => x.group === 'Pages').slice(0, 8), ...items.filter((x) => x.group === 'Actions').slice(0, 4)];
    }
    return list;
  }, [q, items, nav]);

  useEffect(() => { setI(0); }, [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [i]);

  if (!open) return null;

  const run = (it) => { onClose(); setTimeout(() => it?.run?.(), 0); };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((n) => Math.min(n + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((n) => Math.max(n - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[i]); }
  };

  let lastGroup = null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in items-start justify-center bg-black/40 p-4 pt-[12vh]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Command menu"
        className="w-full max-w-xl animate-pop-in overflow-hidden rounded-xl border border-zinc-200 bg-raised shadow-overlay">
        <div className="flex items-center gap-2.5 border-b border-zinc-200 px-4">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          <input
            data-autofocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
            placeholder="Search pages, books and actions…"
            role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list"
            aria-activedescendant={results[i] ? `cmdk-${i}` : undefined}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-zinc-400 focus:outline-none"
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div ref={listRef} id="cmdk-list" role="listbox" aria-label="Results" className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5">
          {!results.length && <p className="px-3 py-6 text-center text-[13px] text-zinc-500">No results.</p>}
          {results.map((it, n) => {
            const head = it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            const Icon = it.icon;
            return (
              <div key={it.id}>
                {head && <div className="px-2.5 pb-1 pt-2.5 text-[12px] font-medium text-zinc-500" role="presentation">{head}</div>}
                <div id={`cmdk-${n}`} data-index={n} role="option" aria-selected={n === i}
                  onMouseMove={() => setI(n)} onClick={() => run(it)}
                  className={`flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-[13px] ${n === i ? 'bg-zinc-100 text-ink' : 'text-zinc-700'}`}>
                  {Icon && <Icon className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />}
                  <span className="min-w-0 flex-1 truncate">{it.label}</span>
                  {it.sub && <span className="hidden shrink-0 text-[12px] text-zinc-500 sm:inline">{it.sub}</span>}
                  {n === i && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-zinc-200 bg-surface px-4 py-2 text-[12px] text-zinc-500">
          <span className="flex items-center gap-1"><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> move</span>
          <span className="flex items-center gap-1"><kbd className="kbd">Enter</kbd> open</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
