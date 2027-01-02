// Settings › Connection — which API server this console uses, how each one is
// answering, and the admin key stored in this browser.
import { LogOut, RotateCcw } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import SettingsCard, { Field } from '../../components/ui/SettingsCard.jsx';
import CopyField from '../../components/ui/CopyField.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { HealthDot } from '../../components/ui/ServerSwitcher.jsx';
import { hostLabel, switchToPrimary, useServerHealth } from '../../components/ui/serverHealth.js';
import { PRIMARY_API } from '../../apiFailover.js';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';

export default function Connection() {
  const { api, key, signOut } = useAuth();
  const { hosts, active, custom } = useServerHealth(api);
  const confirm = useConfirm();

  const leave = async () => {
    if (await confirm({
      title: 'Sign out of this browser?', danger: false, irreversible: false, confirmLabel: 'Sign out',
      message: 'The admin key is removed from this browser. You’ll need it again to sign back in.',
    })) signOut();
  };

  return (
    <>
      <SettingsCard id="servers" title="API server"
        description={custom
          ? 'This console is connected to a custom server instead of Gospelar production.'
          : 'api.gospelar.com and api2.gospelar.com are two addresses for the same Gospelar server and database. Requests go to the first one that answers.'}
        footerNote="Checked every minute."
        footer={!custom && active !== PRIMARY_API && (
          <button type="button" className="btn-ghost btn-sm" onClick={switchToPrimary}>
            <RotateCcw className="h-3.5 w-3.5" /> Use {hostLabel(PRIMARY_API)} again
          </button>
        )}>
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200">
          {hosts.map((h) => (
            <li key={h.url} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <HealthDot ok={h.ok} />
              <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">{hostLabel(h.url)}</code>
              {h.url === active && <StatusBadge tone="info" dot={false}>In use</StatusBadge>}
              <StatusBadge tone={h.ok == null ? 'neutral' : h.ok ? 'success' : 'danger'}>
                {h.ok == null ? 'Checking' : h.ok ? 'Answering' : 'Not answering'}
              </StatusBadge>
              <span className="tabular w-16 text-right text-[13px] text-zinc-500">{h.ok ? `${h.ms} ms` : '—'}</span>
            </li>
          ))}
        </ul>
      </SettingsCard>

      <SettingsCard id="key" title="Admin key"
        description="The key you signed in with. It gives full access to every admin page, so keep it private. It is stored in this browser only."
        footer={<button type="button" className="btn-ghost btn-sm" onClick={leave}><LogOut className="h-3.5 w-3.5" /> Sign out of this browser</button>}>
        <Field label="Key" hint="Hidden until you reveal it.">
          <CopyField value={key} label="Admin key" masked className="max-w-md" />
        </Field>
      </SettingsCard>
    </>
  );
}
