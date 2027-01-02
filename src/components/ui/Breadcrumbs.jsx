// Breadcrumbs — drawn by the shell from nav.js: Section › Group › Page. A page
// can add a last crumb for the record it shows with useCrumb('Church Hymnal').
import { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { NAV, findPage } from '../../nav.js';

const CrumbCtx = createContext({ extra: null, setExtra: () => {} });

export function CrumbProvider({ children }) {
  const [extra, setExtra] = useState(null);
  return <CrumbCtx.Provider value={{ extra, setExtra }}>{children}</CrumbCtx.Provider>;
}

/** Adds a last crumb (e.g. the title of the record on screen). */
export function useCrumb(label) {
  const { setExtra } = useContext(CrumbCtx);
  useEffect(() => {
    setExtra(label || null);
    return () => setExtra(null);   // the crumb leaves with the page that set it
  }, [label, setExtra]);
}

const groupFirst = (parent) => {
  for (const s of NAV) for (const it of s.items) if (it.label === parent && it.children) return it.children[0].to;
  return null;
};

export default function Breadcrumbs() {
  const { pathname } = useLocation();
  const { extra } = useContext(CrumbCtx);
  const page = findPage(pathname);
  if (!page) return null;

  const trail = [];
  if (page.group && page.group !== 'Settings') trail.push({ label: page.group });
  if (page.parent) trail.push({ label: page.parent, to: page.parent === 'Settings' ? '/settings' : groupFirst(page.parent) });
  trail.push({ label: page.label, to: page.to });
  if (extra) trail.push({ label: extra });
  const last = trail.length - 1;
  if (!last) return null;   // a top-level page: the title says it all

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-[13px] text-zinc-500">
        {trail.map((c, i) => (
          <li key={`${c.label}-${i}`} className={`flex min-w-0 items-center gap-1 ${i < last - 1 ? 'hidden sm:flex' : ''}`}>
            {i > 0 && <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-zinc-400 ${i === last - 1 ? 'hidden sm:block' : ''}`} aria-hidden="true" />}
            {i === last
              ? <span aria-current="page" className="truncate font-medium text-ink">{c.label}</span>
              : c.to ? <Link to={c.to} className="truncate rounded hover:text-ink">{c.label}</Link>
              : <span className="truncate">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
