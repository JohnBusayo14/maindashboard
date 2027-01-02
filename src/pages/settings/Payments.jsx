// Settings › Payments — the bank account app users pay into by transfer, and
// a pointer to Pricing. The account comes with GET /api/admin/bank-transfers
// (its `settings`) and is saved with PUT /api/admin/bank-transfer-settings.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tags } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import SettingsCard from '../../components/ui/SettingsCard.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import { BankAccountCard } from '../../components/payments/BankAccount.jsx';

export default function Payments() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const d = await req('/api/admin/bank-transfers?status=submitted');
      setSettings(d.settings || {});
    } catch (e) {
      setError(e.status === 404 ? 'The server doesn’t have bank transfers yet. Deploy the backend first.' : (e.message || 'Check the connection and try again.'));
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      {error ? (
        <div className="rounded-lg border border-zinc-200">
          <EmptyState tone="error" title="The bank account couldn’t be loaded" description={error}
            action={<button type="button" className="btn-ghost btn-sm" onClick={load}>Try again</button>} />
        </div>
      ) : !settings ? (
        <SettingsCard id="bank-account" title="Bank transfer" description="Loading the receiving account…">
          <Skeleton className="h-48 w-full" />
        </SettingsCard>
      ) : (
        <BankAccountCard settings={settings} req={req} toast={toast} onSaved={setSettings} />
      )}

      <SettingsCard id="prices" title="Prices"
        description="What Premium, each Sunday School age group and each book cost, and how long each lasts."
        footer={<Link to="/pricing" className="btn-ghost btn-sm"><Tags className="h-3.5 w-3.5" /> Open Pricing</Link>}
        footerNote="Prices are set per product on the Pricing page." />
    </>
  );
}
