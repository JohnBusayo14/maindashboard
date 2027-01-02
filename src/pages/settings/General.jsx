// Settings › General — switches that change the app for everyone
// (backend routes/appConfig.js):
//   force_ota              → the app installs a new over-the-air update at once
//   sunday_school_premium  → new accounts pay for each Sunday School age group
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import { useConfirm } from '../../components/ui/ConfirmDialog.jsx';
import SettingsCard from '../../components/ui/SettingsCard.jsx';
import Switch from '../../components/ui/Switch.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import { fmtDateTime } from '../../components/ui/format.js';

function SwitchRow({ id, label, on, onChange, children, disabled }) {
  return (
    <div className="flex items-start justify-between gap-6 rounded-md border border-zinc-200 px-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label} · <span className={on ? 'text-brand-700' : 'text-zinc-500'}>{on ? 'On' : 'Off'}</span>
        </label>
        <div className="mt-0.5 text-[13px] text-zinc-500">{children}</div>
      </div>
      <Switch id={id} on={on} onChange={onChange} disabled={disabled} />
    </div>
  );
}

export default function General() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const confirm = useConfirm();

  const [config, setConfig] = useState(null);       // what the server has
  const [error, setError] = useState('');
  const [force, setForce] = useState(true);
  const [ssPaid, setSsPaid] = useState(false);
  const [saving, setSaving] = useState('');

  const apply = (c) => {
    setConfig(c);
    setForce(c.force_ota !== false);
    setSsPaid(c.sunday_school_premium === true);
  };
  const load = useCallback(async () => {
    setError('');
    try { apply(await req('/api/app-config')); }
    catch (e) { setError(e.message || 'The settings could not be loaded.'); }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const serverForce = config ? config.force_ota !== false : true;
  const serverSs = config ? config.sunday_school_premium === true : false;

  const saveForce = async () => {
    setSaving('force');
    try {
      apply(await req('/api/admin/app-config', 'PUT', { force_ota: force }));
      toast.success('Saved. Phones pick this up the next time they check for an update.');
    } catch (e) { toast.error(e.message || 'The setting could not be saved.'); }
    finally { setSaving(''); }
  };

  const saveSs = async () => {
    const ok = await confirm(ssPaid ? {
      title: 'Make Sunday School paid for new users?', danger: false, irreversible: false, confirmLabel: 'Make it paid',
      message: 'Accounts created from now on pay for each age group (Children, Intermediate, Youth, Adult) separately. Everyone who already has an account keeps Sunday School free.',
    } : {
      title: 'Make Sunday School free for everyone?', danger: false, irreversible: false, confirmLabel: 'Make it free',
      message: 'If you make it paid again later, the new-user cut-off starts again from that day.',
    });
    if (!ok) return;
    setSaving('ss');
    try {
      apply(await req('/api/admin/app-config', 'PUT', { sunday_school_premium: ssPaid }));
      toast.success('Saved. Phones pick this up the next time the app opens.');
    } catch (e) { toast.error(e.message || 'The setting could not be saved.'); }
    finally { setSaving(''); }
  };

  if (error) {
    return (
      <div className="card">
        <EmptyState tone="error" title="Couldn’t load the app settings" description={error}
          action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
      </div>
    );
  }

  const since = config?.sunday_school_paid_since;
  return (
    <>
      <SettingsCard id="updates" title="App updates"
        description="What happens on phones when a new over-the-air update of the Gospelar app is published."
        dirty={!!config && force !== serverForce} saving={saving === 'force'} onSave={saveForce}>
        {!config ? <Skeleton className="h-16 w-full" /> : (
          <SwitchRow id="force-ota" label="Install updates straight away" on={force} onChange={setForce}>
            {force
              ? 'The app shows “Updating Gospelar…”, installs the update and restarts.'
              : 'Updates download quietly and apply the next time someone reopens the app.'}
          </SwitchRow>
        )}
      </SettingsCard>

      <SettingsCard id="sunday-school" title="Sunday School for new users"
        description={<>Whether new accounts pay for each Sunday School age group. Prices are set in <Link to="/pricing" className="font-medium text-brand-600 hover:underline">Pricing</Link>. Premium does not include Sunday School.</>}
        dirty={!!config && ssPaid !== serverSs} saving={saving === 'ss'} onSave={saveSs}
        footerNote={serverSs && since ? `Paid for accounts created after ${fmtDateTime(since)}.` : null}>
        {!config ? <Skeleton className="h-16 w-full" /> : (
          <SwitchRow id="ss-paid" label="Paid for new users" on={ssPaid} onChange={setSsPaid}>
            {ssPaid
              ? 'New accounts pay for each age group separately. Older accounts keep it free.'
              : 'The Sunday School Manual is free for everyone, with ads.'}
          </SwitchRow>
        )}
      </SettingsCard>
    </>
  );
}
