// components/ShowInAppSwitch.jsx
// The on/off switch that decides whether a book is in the mobile app.
// On: people can find and open it. Off: it leaves the app's Library, search
// and Home, and any link to it says "Not available right now", even when the
// book has content. Saved as the book's `available` field.
import Switch from './ui/Switch.jsx';

export const SHOW_IN_APP_HELP = {
  on:  'On: people can find and open this book in the Gospelar app.',
  off: 'Off: this book is hidden everywhere in the app, even if it has content.',
};

export default function ShowInAppSwitch({ on, onChange, busy = false, size = 'md', label = 'Show in the app', id }) {
  return (
    <Switch on={on} onChange={onChange} busy={busy} size={size} label={label} id={id}
      title={on ? 'Shown in the app: click to hide' : 'Hidden from the app: click to show'} />
  );
}
