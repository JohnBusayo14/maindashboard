import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutGrid, Library, BookOpen, BookMarked, Zap, Music2, CalendarDays, Languages,
  CreditCard, DollarSign, ShieldCheck, Building2, Trophy, Megaphone, Quote,
  Search, MoreHorizontal, LogOut, ChevronsUpDown, ChevronRight, Flame, Clapperboard,
  KeyRound, Landmark, Bell, Gift, Users, Settings2, Sparkles, ListOrdered, Plus,
  BookCopy, FolderTree, GraduationCap, FileText, MapPin, Layers, HelpCircle,
} from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import { useToast } from './Toast.jsx';
import BookFormModal from './BookFormModal.jsx';
import ShowInAppSwitch from './ShowInAppSwitch.jsx';
import { VICTORY_BOOK_SLUG } from '../pages/victory/victoryData.js';

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar. The library is one group per book (loaded from /api/books), each
// with the pages that edit that book's content underneath it:
//   Sunday School Manual → Units, Lessons, Quizzes, Quarter Info, Bible Verses
//   Victory Month        → its dedicated editor
//   Gospel Hymn Book     → Hymns
//   any other book       → Manage (full editor) + Entries
// plus "Book settings" (details, cover, availability) on every book.
// ─────────────────────────────────────────────────────────────────────────────

const SUNDAY_SCHOOL_LINKS = [
  { to: '/units',        icon: Library,      label: 'Units' },
  { to: '/lessons',      icon: BookOpen,     label: 'Lessons' },
  { to: '/quizzes',      icon: Zap,          label: 'Quizzes' },
  { to: '/quarter-info', icon: CalendarDays, label: 'Quarter Info' },
  { to: '/bible-verses', icon: Quote,        label: 'Bible Verses' },
];

const isSundaySchool = (b) => b.slug === 'sunday-school';

function bookLinks(b) {
  if (isSundaySchool(b))           return SUNDAY_SCHOOL_LINKS;
  if (b.slug === VICTORY_BOOK_SLUG) return [{ to: '/victory', icon: Flame, label: 'Prayer days & vigils' }];
  if (b.slug === 'hymn_book')       return [{ to: '/hymns', icon: Music2, label: 'Hymns' }];
  return [
    { to: `/books/${b.id}/manage`,  icon: Sparkles,    label: 'Manage content' },
    { to: `/books/${b.id}/entries`, icon: ListOrdered, label: 'Entries' },
  ];
}

// Sunday School first, then the app's own order.
const sortBooks = (rows) => [...rows].sort((a, b) =>
  (isSundaySchool(b) - isSundaySchool(a)) || ((a.sort_order ?? 100) - (b.sort_order ?? 100)) || (a.id - b.id));

// Used when the books list can't be loaded, so content stays reachable.
const FALLBACK_BOOKS = [
  { id: 'ss', slug: 'sunday-school', title: 'Sunday School Manual', available: true },
  { id: 'vm', slug: VICTORY_BOOK_SLUG, title: 'Prayer Bulletin', available: true },
  { id: 'hb', slug: 'hymn_book', title: 'Gospel Hymn Book', available: true },
];

const SECTIONS = [
  // Church books by category (pages/archive). Admin-only like every page here:
  // the whole console needs the admin key, and so does every /api/admin route.
  { section: 'GOFAMINT Archive', items: [
    { to: '/archive/books',      icon: BookCopy,   label: 'Books' },
    { to: '/archive/categories', icon: FolderTree, label: 'Categories' },
  ]},
  { section: 'Church Courses', items: [
    { to: '/courses',            icon: GraduationCap, label: 'Courses', end: true },
    { to: '/courses/lessons',    icon: FileText,      label: 'Lessons' },
    { to: '/courses/categories', icon: FolderTree,    label: 'Categories' },
  ]},
  { section: 'Directory', items: [
    { to: '/assemblies', icon: MapPin, label: 'Local Assemblies' },
  ]},
  { section: 'Games', items: [
    { to: '/games/levels',    icon: Layers,     label: 'Levels' },
    { to: '/games/questions', icon: HelpCircle, label: 'Questions' },
  ]},
  { section: 'App content', items: [
    { to: '/translations', icon: Languages,    label: 'Translations' },
    { to: '/videos',       icon: Clapperboard, label: 'Video Library' },
  ]},
  { section: 'Users', items: [
    { to: '/users',        icon: Users,        label: 'All Users' },
    { to: '/accounts',     icon: KeyRound,     label: 'Passwords & Devices' },
  ]},
  { section: 'Commerce', items: [
    { to: '/subscribers',    icon: CreditCard, label: 'Subscribers' },
    { to: '/bank-transfers', icon: Landmark,   label: 'Bank Transfers' },
    { to: '/pricing',        icon: DollarSign, label: 'Pricing' },
    { to: '/banners',        icon: Megaphone,  label: 'Ad Banners' },
  ]},
  { section: 'Engagement', items: [
    { to: '/notifications', icon: Bell, label: 'App Notifications' },
    { to: '/rewards',       icon: Gift, label: 'Rewards' },
  ]},
  { section: 'Churches', items: [
    { to: '/approvals', icon: ShieldCheck, label: 'Approvals' },
    { to: '/churches',  icon: Building2,   label: 'Churches' },
  ]},
  { section: 'Insights', items: [
    { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
  ]},
];

const linkClass = ({ isActive }) =>
  `group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13.5px] font-medium transition ` +
  (isActive ? 'bg-zinc-150 text-ink' : 'text-zinc-600 hover:bg-zinc-100 hover:text-ink');

function NavItem({ it, nested }) {
  const Icon = it.icon;
  return (
    <NavLink to={it.to} end={it.end || it.to === '/'} className={(s) => linkClass(s) + (nested ? ' text-[13px]' : '')}>
      <Icon className={nested ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} />
      <span className="truncate">{it.label}</span>
    </NavLink>
  );
}

const pathMatches = (pathname, to) => pathname === to || pathname.startsWith(to + '/');

export default function Layout() {
  const { signOut, role, api, key } = useAuth();
  const req   = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const { pathname } = useLocation();
  const [q, setQ] = useState('');

  const [books, setBooks]       = useState(null);    // null = loading
  const [open, setOpen]         = useState({});      // book id → expanded
  const [editing, setEditing]   = useState(null);    // book row in the settings modal
  const [creating, setCreating] = useState(false);
  const [switching, setSwitching] = useState({});  // book id → saving its switch

  const loadBooks = useCallback(async () => {
    try {
      const data = await req('/api/books?include=unavailable');
      setBooks(Array.isArray(data) && data.length ? sortBooks(data) : FALLBACK_BOOKS);
    } catch {
      setBooks(FALLBACK_BOOKS);
    }
  }, [req]);
  useEffect(() => { loadBooks(); }, [loadBooks]);

  // The sidebar's quick "Show in the app" switch: saves straight away.
  const switchBook = async (book, available) => {
    setSwitching((s) => ({ ...s, [book.id]: true }));
    setBooks((list) => (list || []).map((b) => (b.id === book.id ? { ...b, available } : b)));
    try {
      await req(`/api/admin/books/${book.id}`, 'PUT', { available });
      toast.success(available ? `${book.title} is now in the app.` : `${book.title} is now hidden from the app.`);
    } catch (e) {
      toast.error(e.message || 'Could not change the switch.');
    } finally {
      setSwitching((s) => ({ ...s, [book.id]: false }));
      loadBooks();
    }
  };

  const groups = useMemo(
    () => (books || FALLBACK_BOOKS).map((b) => ({ book: b, links: bookLinks(b) })),
    [books],
  );

  // Open the book whose page is showing.
  useEffect(() => {
    const hit = groups.find((g) => g.links.some((l) => pathMatches(pathname, l.to)));
    if (hit) setOpen((o) => (o[hit.book.id] ? o : { ...o, [hit.book.id]: true }));
  }, [pathname, groups]);

  const term = q.trim().toLowerCase();
  const visibleGroups = useMemo(() => {
    if (!term) return groups;
    return groups
      .map((g) => (g.book.title.toLowerCase().includes(term)
        ? g
        : { ...g, links: g.links.filter((l) => l.label.toLowerCase().includes(term)) }))
      .filter((g) => g.links.length);
  }, [groups, term]);
  const visibleSections = useMemo(() => {
    if (!term) return SECTIONS;
    return SECTIONS
      .map((s) => ({ ...s, items: s.items.filter((i) => i.label.toLowerCase().includes(term)) }))
      .filter((s) => s.items.length);
  }, [term]);

  // Page title: "Book › Page" inside a book, else the menu label.
  const title = useMemo(() => {
    if (pathname === '/') return 'Dashboard';
    for (const g of groups) {
      const l = g.links.find((x) => pathMatches(pathname, x.to));
      if (l) return `${g.book.title} › ${l.label}`;
    }
    const m = pathname.match(/^\/books\/(\d+)\//);
    if (m) {
      const b = groups.find((g) => String(g.book.id) === m[1]);
      if (b) return b.book.title;
    }
    if (pathname.startsWith('/victory')) return 'Prayer Bulletin';
    const s = SECTIONS.flatMap((x) => x.items).find((i) => pathMatches(pathname, i.to));
    return s?.label || 'Dashboard';
  }, [pathname, groups]);

  return (
    <div className="flex min-h-screen bg-white">
      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-25">
        {/* Brand */}
        <div className="flex items-center justify-between px-3 py-3 border-b border-zinc-200">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-white text-sm font-bold">
              G
            </div>
            <div className="leading-tight">
              <div className="text-[13px] font-semibold text-ink">Gospelar</div>
              <div className="text-[11px] text-zinc-500">Admin Console</div>
              {role === 'super_admin' && (
                <span className="mt-1 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  <ShieldCheck className="h-3 w-3" /> Super Admin
                </span>
              )}
            </div>
          </div>
          <button className="rounded-md p-1 hover:bg-zinc-150 text-zinc-500" title="Switch">
            <ChevronsUpDown className="h-4 w-4" />
          </button>
        </div>

        {/* Quick search */}
        <div className="px-3 py-3 border-b border-zinc-200">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find…"
              className="w-full rounded-md bg-white ring-1 ring-zinc-200 pl-8 pr-8 py-1.5 text-sm placeholder:text-zinc-400 focus:ring-2 focus:ring-brand-600/40 focus:outline-none"
            />
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 hidden md:inline-flex items-center rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
              F
            </kbd>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {(!term || 'dashboard'.includes(term)) && (
            <div className="mb-4">
              <NavItem it={{ to: '/', icon: LayoutGrid, label: 'Dashboard' }} />
            </div>
          )}

          {/* Library: one group per book */}
          {visibleGroups.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Library</span>
                <button
                  onClick={() => setCreating(true)}
                  className="inline-flex items-center gap-0.5 rounded px-1 text-[11px] font-semibold text-zinc-500 hover:bg-zinc-100 hover:text-ink"
                  title="Add a new book to the app library"
                >
                  <Plus className="h-3 w-3" /> New book
                </button>
              </div>
              <div className="flex flex-col gap-0.5">
                {visibleGroups.map(({ book, links }) => {
                  const expanded = !!term || !!open[book.id];
                  const real = Number.isFinite(book.id);
                  return (
                    <div key={book.id}>
                      <button
                        onClick={() => setOpen((o) => ({ ...o, [book.id]: !o[book.id] }))}
                        className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13.5px] font-semibold text-ink hover:bg-zinc-100"
                        aria-expanded={expanded}
                      >
                        <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform ${expanded ? 'rotate-90' : ''}`} />
                        <span className="text-[15px] leading-none">{book.cover_emoji || <BookMarked className="h-4 w-4" />}</span>
                        <span className="truncate">{book.title}</span>
                        {book.available === false && (
                          <span className="ml-auto shrink-0 rounded bg-zinc-200 px-1 text-[9px] font-bold uppercase text-zinc-600" title="Switched off: not in the app">Hidden</span>
                        )}
                      </button>
                      {expanded && (
                        <div className="ml-[15px] mt-0.5 mb-1 flex flex-col gap-0.5 border-l border-zinc-200 pl-2">
                          {real && (
                            <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] font-medium text-zinc-600">
                              <ShowInAppSwitch
                                size="sm"
                                id={`sidebar-switch-${book.id}`}
                                label={`Show ${book.title} in the app`}
                                on={book.available !== false}
                                busy={!!switching[book.id]}
                                onChange={(v) => switchBook(book, v)}
                              />
                              <label htmlFor={`sidebar-switch-${book.id}`} className="cursor-pointer truncate">
                                {book.available === false ? 'Hidden from the app' : 'Shown in the app'}
                              </label>
                            </div>
                          )}
                          {links.map((l) => <NavItem key={l.to} it={l} nested />)}
                          {real && (
                            <button
                              onClick={() => setEditing(book)}
                              className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-ink"
                            >
                              <Settings2 className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">Book settings</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {visibleSections.map((section) => (
            <div key={section.section} className="mb-4">
              <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {section.section}
              </div>
              <div className="flex flex-col gap-0.5">
                {section.items.map((it) => <NavItem key={it.to} it={it} />)}
              </div>
            </div>
          ))}
        </nav>

        {/* Foot */}
        <div className="border-t border-zinc-200 p-3">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-ink"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────────────────────── */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/80 px-5 backdrop-blur">
          <div className="flex items-center gap-2">
            <h1 className="text-[15px] font-semibold text-ink tracking-tight">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100" title="More">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <div className="flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>

      {(creating || editing) && (
        <BookFormModal
          initial={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); loadBooks(); }}
          req={req}
          toast={toast}
        />
      )}
    </div>
  );
}
