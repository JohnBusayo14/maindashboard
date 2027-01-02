// Switch — an on/off control (role="switch"). Use it for settings that are
// either on or off; pair it with a visible label (htmlFor → id).
export default function Switch({ on, onChange, busy = false, disabled = false, size = 'md', label, id, title }) {
  const small = size === 'sm';
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={!!on}
      aria-label={label}
      aria-busy={busy || undefined}
      disabled={busy || disabled}
      onClick={() => onChange(!on)}
      title={title}
      className={
        'relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150 ' +
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg ' +
        'disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-wait ' +
        (small ? 'h-4 w-7 ' : 'h-6 w-11 ') +
        (on ? 'bg-brand-600 hover:bg-brand-700' : 'bg-zinc-300 hover:bg-zinc-400')
      }
    >
      <span
        aria-hidden="true"
        className={
          'inline-block rounded-full bg-[#fff] shadow-sm transition-transform duration-150 ' +
          (small
            ? 'h-3 w-3 ' + (on ? 'translate-x-3.5' : 'translate-x-0.5')
            : 'h-5 w-5 ' + (on ? 'translate-x-[22px]' : 'translate-x-0.5'))
        }
      />
    </button>
  );
}

/** A labelled switch in a bordered row: "Label · On" with help text below. */
export function SwitchRow({ id, label, on, onChange, children, disabled, busy }) {
  return (
    <div className="flex items-start justify-between gap-6 rounded-md border border-zinc-200 px-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label} · <span className={on ? 'text-brand-700' : 'text-zinc-500'}>{on ? 'On' : 'Off'}</span>
        </label>
        {children && <div className="mt-0.5 text-[13px] text-zinc-500">{children}</div>}
      </div>
      <Switch id={id} on={on} onChange={onChange} disabled={disabled} busy={busy} />
    </div>
  );
}
