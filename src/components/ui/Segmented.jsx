// Segmented — a row of filter buttons where exactly one is chosen (a class, a
// type, a status). Sits in a DataTable's toolbar or under a page header.
// options: [{ value, label, count?, dot? (a colour) }]
export default function Segmented({ options, value, onChange, label = 'Filter', className = '' }) {
  return (
    <div role="group" aria-label={label}
      className={`inline-flex max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-md [scrollbar-width:none] border border-zinc-200 bg-surface p-0.5 ${className}`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)}
            className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-[13px] font-medium transition-colors ${
              on ? 'bg-raised text-ink shadow-[0_0_0_1px_rgb(var(--line))]' : 'text-zinc-500 hover:text-ink'}`}>
            {o.dot && <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: o.dot }} aria-hidden="true" />}
            {o.label}
            {o.count != null && <span className="tabular text-[12px] text-zinc-500">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
