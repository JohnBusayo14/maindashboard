// Sidebar — grouped navigation from nav.js. Full (240 px) or collapsed to
// icons (56 px); inside the mobile drawer it is always full.
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NAV, SETTINGS_ITEM } from '../../nav.js';
import { usePending } from './pending.jsx';

const rowBase = 'group relative flex h-8 items-center gap-2.5 rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';
const rowState = (active) => (active ? 'bg-zinc-150 text-ink' : 'text-zinc-600 hover:bg-zinc-100 hover:text-ink');

function Badge({ n, collapsed }) {
  if (!n) return null;
  if (collapsed) return <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden="true" />;
  return <span className="tabular ml-auto rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold leading-[18px] text-white">{n}</span>;
}

function Item({ it, collapsed, counts, onNavigate, nested }) {
  const n = it.badge ? counts[it.badge] : 0;
  const Icon = it.icon;
  return (
    <NavLink to={it.to} end={it.end} onClick={onNavigate}
      title={collapsed ? it.label : undefined}
      aria-label={collapsed || n ? `${it.label}${n ? `, ${n} waiting` : ''}` : undefined}
      className={({ isActive }) => `${rowBase} ${rowState(isActive)} ${collapsed ? 'w-8 justify-center' : nested ? 'pl-[30px] pr-2' : 'px-2'}`}>
      {Icon && !nested && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {!collapsed && <span className="truncate">{it.label}</span>}
      <Badge n={n} collapsed={collapsed} />
    </NavLink>
  );
}

function Group({ it, collapsed, counts, onNavigate }) {
  const { pathname } = useLocation();
  const inside = pathname === it.base || pathname.startsWith(it.base + '/');
  const [open, setOpen] = useState(inside);
  useEffect(() => { if (inside) setOpen(true); }, [inside]);
  const Icon = it.icon;

  if (collapsed) {
    return (
      <NavLink to={it.children[0].to} onClick={onNavigate} title={it.label} aria-label={it.label}
        className={() => `${rowBase} ${rowState(inside)} w-8 justify-center`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </NavLink>
    );
  }
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={`${rowBase} w-full px-2 ${inside && !open ? 'bg-zinc-150 text-ink' : 'text-zinc-600 hover:bg-zinc-100 hover:text-ink'}`}>
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{it.label}</span>
        <ChevronRight className={`ml-auto h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="mt-0.5 flex flex-col gap-0.5">
          {it.children.map((c) => <Item key={c.to} it={c} nested counts={counts} onNavigate={onNavigate} />)}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ collapsed = false, onToggleCollapsed, onNavigate, showCollapse = true }) {
  const { counts } = usePending();
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <nav aria-label="Main" className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {NAV.map((section, si) => (
          <div key={section.label || si} className={si ? 'mt-5' : ''}>
            {section.label && (collapsed
              ? <div className="mx-auto mb-2 h-px w-6 bg-zinc-200" role="presentation" />
              : <h2 className="mb-1 px-2 text-[12px] font-medium text-zinc-500">{section.label}</h2>)}
            <div className={`flex flex-col gap-0.5 ${collapsed ? 'items-center' : ''}`}>
              {section.items.map((it) => it.children
                ? <Group key={it.label} it={it} collapsed={collapsed} counts={counts} onNavigate={onNavigate} />
                : <Item key={it.to} it={it} collapsed={collapsed} counts={counts} onNavigate={onNavigate} />)}
            </div>
          </div>
        ))}
      </nav>
      <div className={`flex shrink-0 flex-col gap-0.5 border-t border-zinc-200 p-3 ${collapsed ? 'items-center' : ''}`}>
        <Item it={SETTINGS_ITEM} collapsed={collapsed} counts={counts} onNavigate={onNavigate} />
        {showCollapse && (
          <button type="button" onClick={onToggleCollapsed}
            className={`${rowBase} ${rowState(false)} ${collapsed ? 'w-8 justify-center' : 'px-2'}`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : undefined}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
      </div>
    </div>
  );
}
