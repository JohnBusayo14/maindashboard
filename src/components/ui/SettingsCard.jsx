// SettingsCard — one group of settings: a title, what it controls, the fields,
// and a footer with its own Save button. Shows "Unsaved changes" while dirty.
// tone="danger" is the red Danger zone card at the bottom of a settings page.
export default function SettingsCard({
  title, description, children, id,
  dirty = false, saving = false, onSave, saveLabel = 'Save', footerNote, footer,
  tone, className = '',
}) {
  const danger = tone === 'danger';
  const hasFooter = footer || onSave || footerNote;
  return (
    <section aria-labelledby={id ? `${id}-title` : undefined}
      className={`overflow-hidden rounded-lg border bg-raised ${danger ? 'border-red-200' : 'border-zinc-200'} ${className}`}>
      <div className="px-5 py-5 sm:px-6">
        <h2 id={id ? `${id}-title` : undefined} className="text-base font-semibold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-1 max-w-2xl text-[13px] text-zinc-500">{description}</p>}
        {children && <div className="mt-5">{children}</div>}
      </div>
      {hasFooter && (
        <div className={`flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 sm:px-6 ${danger ? 'border-red-200 bg-red-50' : 'border-zinc-200 bg-surface'}`}>
          <div className="min-w-0 text-[13px] text-zinc-500">
            {dirty ? <span className="font-medium text-amber-700">Unsaved changes</span> : footerNote}
          </div>
          <div className="flex items-center gap-2">
            {footer}
            {onSave && (
              <button type="button" onClick={onSave} disabled={!dirty || saving} className="btn-primary btn-sm">
                {saving ? 'Saving…' : saveLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** A labelled field row inside a SettingsCard. */
export function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div>
      {label && <label htmlFor={htmlFor} className="label">{label}</label>}
      {children}
      {error ? <p className="mt-1.5 text-[12px] text-red-600" role="alert">{error}</p>
        : hint ? <p className="mt-1.5 text-[12px] text-zinc-500">{hint}</p> : null}
    </div>
  );
}
