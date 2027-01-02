// ServerSwitcher — "Production · api" in the top bar: which API server the
// console is using right now and whether it answers. The menu shows both
// servers with their response times.
import { ChevronsUpDown, RotateCcw, Settings } from 'lucide-react';
import Menu, { MenuItem, MenuLabel, MenuSeparator } from './Menu.jsx';
import { hostLabel, switchToPrimary, useServerHealth } from './serverHealth.js';
import { PRIMARY_API } from '../../apiFailover.js';

export function HealthDot({ ok, className = '' }) {
  const c = ok == null ? 'bg-zinc-400' : ok ? 'bg-emerald-500' : 'bg-red-500';
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${c} ${className}`} aria-hidden="true" />;
}
const healthWord = (ok) => (ok == null ? 'checking' : ok ? 'up' : 'not answering');

export default function ServerSwitcher({ api }) {
  const { hosts, active, custom } = useServerHealth(api);
  const activeHost = hosts.find((h) => h.url === active) || hosts[0];
  const env = custom ? 'Custom server' : 'Production';
  const short = hostLabel(active).split('.')[0];

  return (
    <Menu label="API server" align="start" width="w-72" trigger={(p) => (
      <button {...p} className="flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-[13px] font-medium text-ink hover:bg-zinc-100"
        aria-label={`${env}, ${hostLabel(active)}, ${healthWord(activeHost?.ok)}. Change API server`}>
        <HealthDot ok={activeHost?.ok} />
        <span className="truncate">{env}</span>
        <span className="hidden truncate font-mono text-[12px] text-zinc-500 sm:inline">{short}</span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
      </button>
    )}>
      <MenuLabel>{custom ? 'This console is connected to' : 'Requests go to the first server that answers'}</MenuLabel>
      {hosts.map((h) => (
        <div key={h.url} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px]">
          <HealthDot ok={h.ok} />
          <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink">{hostLabel(h.url)}</span>
          {h.url === active && <span className="rounded bg-zinc-100 px-1.5 text-[11px] font-medium text-zinc-600">In use</span>}
          <span className="tabular w-14 text-right text-[12px] text-zinc-500">{h.ok ? `${h.ms} ms` : healthWord(h.ok)}</span>
        </div>
      ))}
      <MenuSeparator />
      {!custom && active !== PRIMARY_API && (
        <MenuItem icon={RotateCcw} onSelect={switchToPrimary}>Use {hostLabel(PRIMARY_API)} again</MenuItem>
      )}
      <MenuItem icon={Settings} to="/settings/connection">Connection settings</MenuItem>
    </Menu>
  );
}
