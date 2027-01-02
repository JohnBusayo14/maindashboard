// serverHealth.js — which API server the console talks to, and whether each
// one answers. Uses XMLHttpRequest on purpose: window.fetch is wrapped by
// apiFailover.js, which would quietly answer a ping to one host from the other.
import { useEffect, useState } from 'react';
import { API_HOSTS, PRIMARY_API, activeApiHost, onApiHostChange } from '../../apiFailover.js';

const PREF_KEY = 'gospelar_api_host';   // same key apiFailover.js reads on load

export function ping(base, timeout = 6000) {
  return new Promise((resolve) => {
    const started = performance.now();
    const x = new XMLHttpRequest();
    x.open('GET', `${base.replace(/\/$/, '')}/health`);
    x.timeout = timeout;
    x.onload = () => resolve({ ok: x.status >= 200 && x.status < 300, ms: Math.round(performance.now() - started) });
    x.onerror = x.ontimeout = () => resolve({ ok: false, ms: null });
    x.send();
  });
}

export const isGospelarHost = (url) => API_HOSTS.some((h) => String(url || '').replace(/\/$/, '') === h);
export const hostLabel = (url) => String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');

/** { hosts: [{ url, ok, ms }], active, custom } — re-checked every minute. */
export function useServerHealth(api) {
  const custom = !isGospelarHost(api);
  const [active, setActive] = useState(() => (custom ? api : activeApiHost()));
  const [health, setHealth] = useState({});

  useEffect(() => (custom ? undefined : onApiHostChange((h) => setActive(h))), [custom]);
  useEffect(() => { setActive(custom ? api : activeApiHost()); }, [api, custom]);

  useEffect(() => {
    let alive = true;
    const list = custom ? [api] : API_HOSTS;
    const check = async () => {
      const res = await Promise.all(list.map((h) => ping(h)));
      if (alive) setHealth(Object.fromEntries(list.map((h, i) => [h, res[i]])));
    };
    check();
    const t = setInterval(check, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [api, custom]);

  const hosts = (custom ? [api] : API_HOSTS).map((url) => ({ url, ...(health[url] || { ok: null, ms: null }) }));
  return { hosts, active, custom };
}

/** Forget a fallback and reload, so requests start on the primary server again. */
export function switchToPrimary() {
  try { localStorage.setItem(PREF_KEY, JSON.stringify({ host: PRIMARY_API, at: 0 })); } catch { /* ignore */ }
  window.location.reload();
}
