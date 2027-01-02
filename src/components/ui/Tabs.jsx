// Tabs — underlined tabs under a page header. Either local state
// (value + onChange) or links (each tab has `to`). Arrow keys move between tabs.
import { NavLink } from 'react-router-dom';

const base = 'relative inline-flex h-10 items-center gap-2 whitespace-nowrap border-b-2 px-1 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-t';
const on  = 'border-ink text-ink';
const off = 'border-transparent text-zinc-500 hover:text-ink';

function Count({ n }) {
  if (n == null) return null;
  return <span className="tabular rounded-full bg-zinc-100 px-1.5 text-[11px] font-medium text-zinc-600">{n}</span>;
}

export default function Tabs({ tabs, value, onChange, label = 'Sections', className = '' }) {
  // Tabs that are links are navigation (aria-current), not an ARIA tablist.
  if (tabs.some((t) => t.to)) {
    return (
      <nav aria-label={label} className={`flex gap-5 overflow-x-auto shadow-[inset_0_-1px_0_rgb(var(--line))] [scrollbar-width:none] ${className}`}>
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `${base} ${isActive ? on : off}`}>
            {t.label}<Count n={t.count} />
          </NavLink>
        ))}
      </nav>
    );
  }
  const onKeyDown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const els = [...e.currentTarget.querySelectorAll('[role=tab]')];
    const i = els.indexOf(document.activeElement);
    const next = els[(i + (e.key === 'ArrowRight' ? 1 : -1) + els.length) % els.length];
    next?.focus(); next?.click();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown}
      className={`flex gap-5 overflow-x-auto shadow-[inset_0_-1px_0_rgb(var(--line))] [scrollbar-width:none] ${className}`}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)} className={`${base} ${value === t.id ? on : off}`}>
          {t.label}<Count n={t.count} />
        </button>
      ))}
    </div>
  );
}
