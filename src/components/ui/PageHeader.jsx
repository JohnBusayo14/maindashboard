// PageHeader — title, one line saying what the page is for, and the page's
// actions on the right (primary last). Breadcrumbs sit above it, drawn by the
// shell from nav.js.
export default function PageHeader({ title, description, actions, children, className = '' }) {
  return (
    <div className={`mb-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-zinc-500">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

/** The padded column every page sits in. */
export function Page({ children, width = 'max-w-[1200px]' }) {
  return <div className={`mx-auto w-full ${width} px-4 pb-16 pt-2 sm:px-6 lg:px-8`}>{children}</div>;
}
