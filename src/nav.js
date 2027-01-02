// nav.js — the one map of the console. The sidebar, the breadcrumbs and the
// command palette all read from here, so a page added once shows up in all
// three. `badge` names a pending-work counter from usePending().
import {
  LayoutGrid, Library, BookOpen, Flame, Music2, BookCopy, GraduationCap, Gamepad2,
  Clapperboard, Languages, Users, Building2, ShieldCheck, MapPin, CreditCard,
  Landmark, DollarSign, Megaphone, Bell, Gift, Trophy, Settings, PlugZap, SlidersHorizontal, Wallet, Mail,
} from 'lucide-react';

export const NAV = [
  { items: [
    { to: '/', end: true, icon: LayoutGrid, label: 'Overview', description: 'Activity, subscriptions and work waiting for you.' },
  ]},
  { label: 'Content', items: [
    { to: '/library', icon: Library, label: 'Library', description: 'Every book in the app, and whether it is shown.' },
    { label: 'Sunday School', icon: BookOpen, base: '/sunday-school', children: [
      { to: '/sunday-school/units',    label: 'Units' },
      { to: '/sunday-school/lessons',  label: 'Lessons' },
      { to: '/sunday-school/quizzes',  label: 'Quizzes' },
      { to: '/sunday-school/quarters', label: 'Quarters' },
      { to: '/sunday-school/verses',   label: 'Bible verses' },
    ]},
    { to: '/prayer-bulletin', icon: Flame,  label: 'Prayer Bulletin', description: 'Prayer days and vigils.' },
    { to: '/hymns',           icon: Music2, label: 'Hymns', description: 'The Gospel Hymn Book and translations.' },
    { label: 'GOFAMINT Archive', icon: BookCopy, base: '/archive', children: [
      { to: '/archive/books',      label: 'Books' },
      { to: '/archive/categories', label: 'Categories' },
    ]},
    { label: 'Church Courses', icon: GraduationCap, base: '/courses', children: [
      { to: '/courses', end: true,  label: 'Courses' },
      { to: '/courses/lessons',     label: 'Lessons' },
      { to: '/courses/categories',  label: 'Categories' },
    ]},
    { label: 'Bible Games', icon: Gamepad2, base: '/games', children: [
      { to: '/games/levels',    label: 'Levels' },
      { to: '/games/questions', label: 'Questions' },
    ]},
    { to: '/videos',       icon: Clapperboard, label: 'Video library' },
    { to: '/translations', icon: Languages,    label: 'Translations' },
  ]},
  { label: 'People', items: [
    { to: '/users',      icon: Users,       label: 'Users' },
    { to: '/churches',   icon: Building2,   label: 'Churches' },
    { to: '/approvals',  icon: ShieldCheck, label: 'Approvals', badge: 'applications' },
    { to: '/assemblies', icon: MapPin,      label: 'Local assemblies', badge: 'updates' },
  ]},
  { label: 'Money', items: [
    { to: '/subscribers',    icon: CreditCard, label: 'Subscribers' },
    { to: '/bank-transfers', icon: Landmark,   label: 'Bank transfers', badge: 'transfers' },
    { to: '/pricing',        icon: DollarSign, label: 'Pricing' },
    { to: '/banners',        icon: Megaphone,  label: 'Ad banners' },
  ]},
  { label: 'Engagement', items: [
    { to: '/notifications', icon: Bell,   label: 'Notifications' },
    { to: '/rewards',       icon: Gift,   label: 'Rewards' },
    { to: '/leaderboard',   icon: Trophy, label: 'Leaderboard' },
  ]},
];

export const SETTINGS_ITEM = { to: '/settings', icon: Settings, label: 'Settings' };

export const SETTINGS_NAV = [
  { to: '/settings/general', icon: SlidersHorizontal, label: 'General', description: 'App updates and whether Sunday School is paid for new users.' },
  { to: '/settings/payments', icon: Wallet, label: 'Payments', description: 'The bank account app users pay into by transfer, and where prices are set.' },
  { to: '/settings/email', icon: Mail, label: 'Email', description: 'Whether the server can send email, with a test send.' },
  { to: '/settings/connection', icon: PlugZap, label: 'Connection', description: 'The API server this console talks to, and your admin key.' },
];

const matches = (pathname, it) =>
  it.end ? pathname === it.to : (pathname === it.to || pathname.startsWith(it.to + '/'));

/** Every page as { to, label, group, parent?, icon } — for search and breadcrumbs. */
export function flatPages() {
  const out = [];
  for (const section of NAV) {
    for (const it of section.items) {
      if (it.children) {
        for (const c of it.children) out.push({ ...c, icon: it.icon, group: section.label, parent: it.label });
      } else out.push({ ...it, group: section.label });
    }
  }
  for (const s of SETTINGS_NAV) out.push({ ...s, group: 'Settings', parent: 'Settings' });
  return out;
}

/** The nav entry for a path: the longest match wins (so /courses/lessons beats /courses). */
export function findPage(pathname) {
  let best = null;
  for (const p of flatPages()) {
    const hit = p.to === '/' ? pathname === '/' : (pathname === p.to || pathname.startsWith(p.to + '/'));
    if (hit && (!best || p.to.length > best.to.length)) best = p;
  }
  return best;
}

export { matches as pathMatches };
