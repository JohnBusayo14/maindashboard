// focus.js — keeps keyboard focus inside an open dialog, sheet or drawer, and
// gives it back to whatever opened it when it closes.
import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open traps, newest last: only the top one reacts to Tab and Esc.
const stack = [];

export function focusables(root) {
  return root ? [...root.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement) : [];
}

/** While `active`, Tab cycles inside `ref`; Esc calls onEscape. */
export function useFocusTrap(ref, active, onEscape) {
  const esc = useRef(onEscape);
  esc.current = onEscape;
  useEffect(() => {
    if (!active) return undefined;
    const opener = document.activeElement;
    const root = ref.current;
    // Marked element first, then the first form field, then anything focusable.
    const first = root?.querySelector('[data-autofocus]')
      || focusables(root).find((el) => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))
      || focusables(root)[0] || root;
    // After paint, so portals and animations are in place.
    const t = setTimeout(() => first?.focus?.({ preventScroll: true }), 0);

    const me = {};
    stack.push(me);
    const onKey = (e) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape' && esc.current) { e.stopPropagation(); esc.current(); return; }
      if (e.key !== 'Tab' || !root) return;
      const list = focusables(root);
      if (!list.length) { e.preventDefault(); return; }
      const i = list.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); list[list.length - 1].focus(); }
      else if (!e.shiftKey && i === list.length - 1) { e.preventDefault(); list[0].focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(t);
      stack.splice(stack.indexOf(me), 1);
      document.removeEventListener('keydown', onKey, true);
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Locks page scroll while `active`. */
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [active]);
}
