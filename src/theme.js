// theme.js — Light / Dark / System. The choice is stored; "system" follows the
// computer's setting live. index.html applies the saved theme before the first
// paint with the same storage key, so pages never flash.
import { useEffect, useState } from 'react';

const KEY = 'gospelar_admin_theme';
export const THEMES = ['system', 'light', 'dark'];
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const listeners = new Set();

export function getTheme() {
  try { const t = localStorage.getItem(KEY); return THEMES.includes(t) ? t : 'system'; } catch { return 'system'; }
}

function apply(theme) {
  const dark = theme === 'dark' || (theme === 'system' && media?.matches);
  document.documentElement.classList.toggle('dark', !!dark);
}

export function setTheme(theme) {
  if (!THEMES.includes(theme)) return;
  try { localStorage.setItem(KEY, theme); } catch { /* storage blocked */ }
  apply(theme);
  listeners.forEach((fn) => fn(theme));
}

media?.addEventListener?.('change', () => { if (getTheme() === 'system') apply('system'); });

/** [theme, setTheme] — re-renders when the theme changes anywhere. */
export function useTheme() {
  const [theme, set] = useState(getTheme);
  useEffect(() => { listeners.add(set); return () => listeners.delete(set); }, []);
  return [theme, setTheme];
}
