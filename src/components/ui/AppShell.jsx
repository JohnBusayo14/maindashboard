// AppShell — the frame around every signed-in page:
//   top bar (logo, server switcher, search, inbox, profile)
//   sidebar  (240 px ≥1280; icons only 768–1279 unless expanded; a drawer <768)
//   breadcrumbs + the page (<Outlet/>)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Menu as MenuIcon, Monitor, Moon, Search, Settings, Sun, LogOut, X, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useTheme } from '../../theme.js';
import Sidebar from './Sidebar.jsx';
import Breadcrumbs, { CrumbProvider } from './Breadcrumbs.jsx';
import CommandPalette from './CommandPalette.jsx';
import InboxBell from './InboxBell.jsx';
import ServerSwitcher from './ServerSwitcher.jsx';
import Menu, { MenuItem, MenuLabel, MenuRadio, MenuSeparator } from './Menu.jsx';
import { PendingProvider } from './pending.jsx';
import { useFocusTrap, useScrollLock } from './focus.js';

const SIDEBAR_KEY = 'gospelar_admin_sidebar';

function useMedia(query) {
  const [hit, setHit] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setHit(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return hit;
}

export default function AppShell() {
  const { signOut, api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const { pathname } = useLocation();

  const wide = useMedia('(min-width: 1280px)');
  const mobile = !useMedia('(min-width: 768px)');
  const [pref, setPref] = useState(() => localStorage.getItem(SIDEBAR_KEY));   // 'collapsed' | 'expanded' | null
  const collapsed = pref ? pref === 'collapsed' : !wide;
  const toggleCollapsed = () => {
    const next = collapsed ? 'expanded' : 'collapsed';
    localStorage.setItem(SIDEBAR_KEY, next);
    setPref(next);
  };

  const [drawer, setDrawer] = useState(false);
  useEffect(() => { setDrawer(false); }, [pathname]);
  useEffect(() => { if (!mobile) setDrawer(false); }, [mobile]);

  const [palette, setPalette] = useState(false);
  const [books, setBooks] = useState([]);
  const loadBooks = useCallback(async () => {
    try { const d = await req('/api/books?include=unavailable'); setBooks(Array.isArray(d) ? d : []); } catch { /* palette still works */ }
  }, [req]);
  useEffect(() => { loadBooks(); }, [loadBooks]);
  useEffect(() => { if (palette) loadBooks(); }, [palette, loadBooks]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Scroll to the top of the page on navigation.
  const mainRef = useRef(null);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <PendingProvider req={req}>
      <CrumbProvider>
        <a href="#main" className="sr-only z-[70] rounded-md bg-raised px-3 py-2 text-sm font-medium text-ink shadow-overlay focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          Skip to content
        </a>
        <div className="min-h-screen bg-bg">
          <TopBar api={api} onMenu={() => setDrawer(true)} mobile={mobile} onSearch={() => setPalette(true)} signOut={signOut} />
          <div className="flex">
            {!mobile && (
              <aside aria-label="Sidebar"
                className={`sticky top-12 flex h-[calc(100vh-3rem)] shrink-0 flex-col border-r border-zinc-200 bg-surface transition-[width] duration-150 ${collapsed ? 'w-14' : 'w-60'}`}>
                <Sidebar collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
              </aside>
            )}
            <main id="main" ref={mainRef} tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
              <div className="mx-auto flex h-11 w-full max-w-[1200px] items-center px-4 sm:px-6 lg:px-8">
                <Breadcrumbs />
              </div>
              <Outlet />
            </main>
          </div>
        </div>
        {mobile && drawer && <MobileNav onClose={() => setDrawer(false)} />}
        <CommandPalette open={palette} onClose={() => setPalette(false)} books={books} signOut={signOut} />
      </CrumbProvider>
    </PendingProvider>
  );
}

function TopBar({ api, onMenu, mobile, onSearch, signOut }) {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  return (
    <header className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-zinc-200 bg-bg/90 px-3 backdrop-blur supports-[backdrop-filter]:bg-bg/75 sm:px-4">
      {mobile && (
        <button type="button" onClick={onMenu} className="btn-icon" aria-label="Open navigation"><MenuIcon className="h-4 w-4" /></button>
      )}
      <Link to="/" className="flex shrink-0 items-center gap-2 rounded-md pr-1" aria-label="Gospelar Admin, overview">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-[13px] font-bold text-white" aria-hidden="true">G</span>
        <span className="hidden text-[14px] font-semibold tracking-tight text-ink sm:inline">Gospelar Admin</span>
      </Link>
      <span className="text-zinc-300" aria-hidden="true">/</span>
      <ServerSwitcher api={api} />

      <div className="ml-auto flex items-center gap-1.5">
        <button type="button" onClick={onSearch}
          className="flex h-8 items-center gap-2 rounded-md border border-zinc-200 bg-raised px-2.5 text-[13px] text-zinc-500 hover:border-zinc-300 hover:text-ink sm:w-56"
          aria-label="Search and commands" aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}>
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden flex-1 text-left sm:inline">Search…</span>
          <kbd className="kbd hidden sm:inline-flex">{mac ? '⌘' : 'Ctrl'} K</kbd>
        </button>
        <InboxBell />
        <ProfileMenu signOut={signOut} />
      </div>
    </header>
  );
}

function ProfileMenu({ signOut }) {
  const [theme, setTheme] = useTheme();
  return (
    <Menu label="Account" width="w-60" trigger={(p) => (
      <button {...p} aria-label="Account menu"
        className="ml-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-[11px] font-semibold text-zinc-700 hover:border-zinc-300">
        SA
      </button>
    )}>
      <div className="flex items-center gap-2.5 px-2 py-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-700" aria-hidden="true"><ShieldCheck className="h-4 w-4" /></span>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink">Super admin</div>
          <div className="truncate text-[12px] text-zinc-500">Signed in with the admin key</div>
        </div>
      </div>
      <MenuSeparator />
      <MenuLabel>Theme</MenuLabel>
      <MenuRadio icon={Monitor} checked={theme === 'system'} onSelect={() => setTheme('system')}>System</MenuRadio>
      <MenuRadio icon={Sun}     checked={theme === 'light'}  onSelect={() => setTheme('light')}>Light</MenuRadio>
      <MenuRadio icon={Moon}    checked={theme === 'dark'}   onSelect={() => setTheme('dark')}>Dark</MenuRadio>
      <MenuSeparator />
      <MenuItem icon={Settings} to="/settings">Settings</MenuItem>
      <MenuItem icon={LogOut} onSelect={signOut}>Sign out</MenuItem>
    </Menu>
  );
}

function MobileNav({ onClose }) {
  const ref = useRef(null);
  useFocusTrap(ref, true, onClose);
  useScrollLock(true);
  return (
    <div className="fixed inset-0 z-50 animate-fade-in bg-black/40" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Navigation"
        className="flex h-full w-[min(18rem,85vw)] animate-slide-in-left flex-col border-r border-zinc-200 bg-surface shadow-overlay">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-200 px-3">
          <span className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-[13px] font-bold text-white" aria-hidden="true">G</span>
            Gospelar Admin
          </span>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close navigation"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <Sidebar showCollapse={false} onNavigate={onClose} />
        </div>
      </div>
    </div>
  );
}
