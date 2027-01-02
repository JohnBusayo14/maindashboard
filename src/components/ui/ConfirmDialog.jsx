// ConfirmDialog — replaces window.confirm().
//
//   const confirm = useConfirm();
//   if (!(await confirm({ title: 'Delete Grace Assembly?', message: '…',
//                         confirmLabel: 'Delete church', typeToConfirm: 'Grace Assembly' }))) return;
//
// `typeToConfirm` asks the person to type the name before the red button
// works — used for deletes that take other records with them (DESIGN.md).
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Modal from '../Modal.jsx';

const ConfirmCtx = createContext(null);

export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null);
  const [typed, setTyped] = useState('');
  const resolver = useRef(null);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve;
    setTyped('');
    setAsk(typeof opts === 'string' ? { title: opts } : opts);
  }), []);

  const finish = (ok) => {
    resolver.current?.(ok);
    resolver.current = null;
    setAsk(null);
  };

  const danger = ask?.danger !== false;
  const needs = ask?.typeToConfirm;
  const ready = !needs || typed.trim() === String(needs).trim();

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {ask && (
        <Modal open onClose={() => finish(false)} title={ask.title || 'Are you sure?'} size="sm"
          footer={
            <>
              <button type="button" className="btn-ghost" onClick={() => finish(false)} data-autofocus={danger && !needs ? true : undefined}>{ask.cancelLabel || 'Cancel'}</button>
              <button type="button" className={danger ? 'btn-danger' : 'btn-primary'} disabled={!ready} onClick={() => finish(true)}
                data-autofocus={!danger && !needs ? true : undefined}>
                {ask.confirmLabel || (danger ? 'Delete' : 'Confirm')}
              </button>
            </>
          }>
          {ask.message && <div className="text-sm text-zinc-600">{ask.message}</div>}
          {danger && ask.irreversible !== false && (
            <p className="mt-2 text-[13px] text-zinc-500">This can’t be undone.</p>
          )}
          {needs && (
            <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (ready) finish(true); }}>
              <label htmlFor="confirm-type" className="label">
                Type <span className="font-mono font-semibold text-ink">{needs}</span> to confirm
              </label>
              <input id="confirm-type" className="input font-mono" value={typed} autoComplete="off" spellCheck={false}
                onChange={(e) => setTyped(e.target.value)} data-autofocus />
            </form>
          )}
        </Modal>
      )}
    </ConfirmCtx.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmCtx);
