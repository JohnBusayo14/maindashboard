// components/ShowInAppSwitch.jsx
// The on/off switch that decides whether a book is in the mobile app.
// On: people can find and open it. Off: it leaves the app's Library, search
// and Home, and any link to it says "Not available right now", even when the
// book has content. Saved as the book's `available` field.

export const SHOW_IN_APP_HELP = {
  on:  'On: people can find and open this book in the Gospelar app.',
  off: 'Off: this book is hidden everywhere in the app, even if it has content.',
};

export default function ShowInAppSwitch({ on, onChange, busy = false, size = 'md', label = 'Show in the app', id }) {
  const small = size === 'sm';
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={!!on}
      aria-label={label}
      aria-busy={busy || undefined}
      disabled={busy}
      onClick={() => onChange(!on)}
      title={on ? 'Shown in the app: click to hide' : 'Hidden from the app: click to show'}
      className={
        'relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150 ' +
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
        'disabled:cursor-wait disabled:opacity-60 active:scale-95 ' +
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
