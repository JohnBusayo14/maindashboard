// pending.jsx — counts of work waiting for the admin: church applications,
// bank transfers to check, and church profile updates. Shared by the sidebar
// badges and the inbox bell. Refreshed every 2 minutes, when the tab regains
// focus, and whenever a page calls refresh() after approving something.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const PendingCtx = createContext({ counts: {}, total: 0, refresh: () => {} });

export function PendingProvider({ req, children }) {
  const [counts, setCounts] = useState({});

  const refresh = useCallback(async () => {
    const [apps, transfers, updates] = await Promise.allSettled([
      req('/api/admin/church-applications?status=pending'),
      req('/api/admin/bank-transfers?status=submitted'),
      req('/api/admin/assembly-updates?status=pending'),
    ]);
    setCounts({
      applications: apps.status === 'fulfilled' ? (apps.value?.applications?.length ?? apps.value?.count ?? 0) : null,
      transfers: transfers.status === 'fulfilled' ? (transfers.value?.counts?.submitted ?? transfers.value?.requests?.length ?? 0) : null,
      updates: updates.status === 'fulfilled' ? (updates.value?.updates?.length ?? 0) : null,
    });
  }, [req]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 120000);
    const onFocus = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onFocus); };
  }, [refresh]);

  const value = useMemo(() => ({
    counts,
    total: Object.values(counts).reduce((a, n) => a + (n || 0), 0),
    refresh,
  }), [counts, refresh]);

  return <PendingCtx.Provider value={value}>{children}</PendingCtx.Provider>;
}

export const usePending = () => useContext(PendingCtx);
