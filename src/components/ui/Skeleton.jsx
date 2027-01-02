// Skeleton — grey placeholders shaped like the content that is loading.
export default function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded bg-zinc-100 ${className}`} aria-hidden="true" />;
}

export function SkeletonLines({ lines = 3 }) {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-3.5 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function SkeletonRows({ rows = 6, cols = 4 }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden="true">
          {Array.from({ length: cols }, (_, c) => (
            <td key={c} className="px-4 py-3"><Skeleton className={`h-3.5 ${c === 0 ? 'w-40' : 'w-20'}`} /></td>
          ))}
        </tr>
      ))}
    </>
  );
}
