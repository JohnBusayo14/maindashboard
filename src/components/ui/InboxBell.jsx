// InboxBell — the work waiting for you, with a count. Each row opens the page
// where it is handled.
import { Bell, Landmark, MapPin, ShieldCheck } from 'lucide-react';
import Menu, { MenuItem, MenuLabel } from './Menu.jsx';
import { usePending } from './pending.jsx';

const ROWS = [
  { key: 'applications', to: '/approvals',      icon: ShieldCheck, one: 'church application', many: 'church applications' },
  { key: 'transfers',    to: '/bank-transfers', icon: Landmark,    one: 'bank transfer to check', many: 'bank transfers to check' },
  { key: 'updates',      to: '/assemblies?tab=updates', icon: MapPin, one: 'church profile update', many: 'church profile updates' },
];

export default function InboxBell() {
  const { counts, total } = usePending();
  const label = total ? `Inbox, ${total} waiting` : 'Inbox, nothing waiting';
  return (
    <Menu label="Inbox" width="w-72" trigger={(p) => (
      <button {...p} className="btn-icon relative" aria-label={label}>
        <Bell className="h-4 w-4" />
        {total > 0 && (
          <span className="tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white" aria-hidden="true">
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>
    )}>
      <MenuLabel>Waiting for you</MenuLabel>
      {ROWS.map((r) => {
        const n = counts[r.key];
        return (
          <MenuItem key={r.key} icon={r.icon} to={r.to} hint={n == null ? '—' : String(n)}>
            {n == null ? r.many : `${n === 1 ? r.one : r.many}`}
          </MenuItem>
        );
      })}
      {total === 0 && <p className="px-2 pb-1.5 pt-1 text-[12px] text-zinc-500">All caught up.</p>}
    </Menu>
  );
}
