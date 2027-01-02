// DataTable — every list in the console.
//
// columns: [{ id, header, cell: (row) => node, sortValue?: (row) => value,
//             align?: 'right', className?, hideable? (default true), hidden? }]
// Client mode (default): pass all `rows`; search, sort and paging happen here.
// Server mode: pass `server={{ page, pageSize, total, onPage }}` and handle
// search/sort yourself (onSearch, rows already filtered).
//
// rowActions(row) → [{ label, icon, onSelect, to, danger }]   (the "…" menu)
// rowLabel(row)   → a name for the row, so its menu reads "Actions for …"
// bulkActions     → [{ label, icon, danger, onRun(selectedRows) }]
import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, MoreHorizontal, Search, X } from 'lucide-react';
import Menu, { MenuItem, MenuLabel } from './Menu.jsx';
import EmptyState from './EmptyState.jsx';
import { SkeletonRows } from './Skeleton.jsx';

// Columns that make way on small screens: hideBelow: 'sm' | 'md' | 'lg'.
const BELOW = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };

export default function DataTable({
  columns, rows = [], rowKey = (r) => r.id, label,
  loading = false, error, onRetry,
  searchText, searchPlaceholder = 'Search', onSearch, searchValue,
  filters, toolbar, pageSize = 25, server,
  rowActions, rowLabel, bulkActions, onRowClick,
  empty = {}, storageKey, initialSort, dense = false,
}) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(initialSort || null);      // { id, dir: 'asc' | 'desc' }
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState(() => new Set());
  const [hidden, setHidden] = useState(() => {
    try { const s = storageKey && JSON.parse(localStorage.getItem(`table.${storageKey}`) || 'null'); if (Array.isArray(s)) return new Set(s); } catch { /* ignore */ }
    return new Set(columns.filter((c) => c.hidden).map((c) => c.id));
  });
  useEffect(() => { if (storageKey) localStorage.setItem(`table.${storageKey}`, JSON.stringify([...hidden])); }, [hidden, storageKey]);

  const query = onSearch ? (searchValue ?? '') : q;
  const setQuery = (v) => { if (onSearch) onSearch(v); else setQ(v); setPage(1); };

  const visible = columns.filter((c) => !hidden.has(c.id));

  const filtered = useMemo(() => {
    if (server || onSearch || !searchText || !q.trim()) return rows;
    const term = q.trim().toLowerCase();
    return rows.filter((r) => String(searchText(r) || '').toLowerCase().includes(term));
  }, [rows, q, searchText, server, onSearch]);

  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.id === sort.id);
    if (!col?.sortValue) return filtered;
    const dir = sort.dir === 'desc' ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const x = col.sortValue(a), y = col.sortValue(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * dir;
    });
  }, [filtered, sort, columns]);

  const total = server ? server.total : sorted.length;
  const size = server ? server.pageSize : pageSize;
  const current = server ? server.page : Math.min(page, Math.max(1, Math.ceil(total / size)));
  const pageRows = server ? sorted : sorted.slice((current - 1) * size, current * size);
  const pages = Math.max(1, Math.ceil(total / size));
  const goto = (p) => (server ? server.onPage(p) : setPage(p));

  const keys = pageRows.map(rowKey);
  const allPicked = keys.length > 0 && keys.every((k) => picked.has(k));
  const selectedRows = rows.filter((r) => picked.has(rowKey(r)));
  const toggleAll = () => setPicked((s) => { const n = new Set(s); keys.forEach((k) => (allPicked ? n.delete(k) : n.add(k))); return n; });
  const toggle = (k) => setPicked((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const clickSort = (c) => {
    if (!c.sortValue) return;
    setSort((s) => (s?.id !== c.id ? { id: c.id, dir: 'asc' } : s.dir === 'asc' ? { id: c.id, dir: 'desc' } : null));
  };

  const showSearch = !!(searchText || onSearch);
  const colSpan = visible.length + (bulkActions ? 1 : 0) + (rowActions ? 1 : 0);
  const pad = dense ? 'py-2' : 'py-3';

  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-raised">
      {(showSearch || filters || toolbar || columns.some((c) => c.hideable !== false)) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2.5">
          {showSearch && (
            <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={searchPlaceholder}
                aria-label={searchPlaceholder} className="input h-8 py-0 pl-8 pr-7 text-[13px]" />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-ink"><X className="h-3.5 w-3.5" /></button>
              )}
            </div>
          )}
          {filters}
          <div className="ml-auto flex items-center gap-2">
            {toolbar}
            {columns.some((c) => c.hideable !== false) && (
              <Menu label="Columns" width="w-52" trigger={(p) => (
                <button {...p} className="btn-ghost btn-sm" aria-label="Choose columns"><Columns3 className="h-3.5 w-3.5" /><span className="hidden sm:inline">Columns</span></button>
              )}>
                <MenuLabel>Show columns</MenuLabel>
                {columns.filter((c) => c.hideable !== false).map((c) => (
                  <ColumnToggle key={c.id} on={!hidden.has(c.id)} label={typeof c.header === 'string' ? c.header : c.id}
                    onToggle={() => setHidden((h) => { const n = new Set(h); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; })} />
                ))}
              </Menu>
            )}
          </div>
        </div>
      )}

      {bulkActions && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-brand-50 px-3 py-2 text-[13px]" role="region" aria-label="Bulk actions">
          <span className="font-medium text-ink">{selectedRows.length} selected</span>
          {bulkActions.map((a) => (
            <button key={a.label} type="button" onClick={async () => { await a.onRun(selectedRows); setPicked(new Set()); }}
              className={a.danger ? 'btn-danger btn-sm' : 'btn-ghost btn-sm'}>
              {a.icon && <a.icon className="h-3.5 w-3.5" />}{a.label}
            </button>
          ))}
          <button type="button" onClick={() => setPicked(new Set())} className="btn-icon ml-auto" aria-label="Clear selection"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="relative overflow-x-auto">
        <table className="w-full text-[13px]" aria-label={label} aria-busy={loading || undefined}>
          <thead>
            <tr className="border-b border-zinc-200 bg-surface text-left text-[12px] font-medium text-zinc-500">
              {bulkActions && (
                <th scope="col" className="w-10 px-3">
                  <input type="checkbox" checked={allPicked} onChange={toggleAll} aria-label="Select all rows on this page" className="h-4 w-4 rounded border-zinc-300 accent-brand-600" />
                </th>
              )}
              {visible.map((c) => {
                const active = sort?.id === c.id;
                return (
                  <th key={c.id} scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`whitespace-nowrap px-3 py-2.5 font-medium sm:px-4 ${c.align === 'right' ? 'text-right' : ''} ${BELOW[c.hideBelow] || ''} ${c.headerClassName || ''}`}>
                    {c.sortValue ? (
                      <button type="button" onClick={() => clickSort(c)}
                        className={`inline-flex items-center gap-1 rounded hover:text-ink ${active ? 'text-ink' : ''}`}>
                        {c.header}
                        {active && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                      </button>
                    ) : c.header}
                  </th>
                );
              })}
              {rowActions && <th scope="col" className="w-10 px-1 sm:px-3"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {loading && !rows.length ? (
              <SkeletonRows rows={6} cols={colSpan} />
            ) : error ? (
              <tr><td colSpan={colSpan}>
                <EmptyState tone="error" title="Couldn’t load this list" description={error}
                  action={onRetry && <button type="button" className="btn-ghost btn-sm" onClick={onRetry}>Try again</button>} compact />
              </td></tr>
            ) : !pageRows.length ? (
              <tr><td colSpan={colSpan}>
                {query
                  ? <EmptyState icon={Search} title="No matches" description={`Nothing matches “${query}”.`} compact
                      action={<button type="button" className="btn-ghost btn-sm" onClick={() => setQuery('')}>Clear search</button>} />
                  : <EmptyState icon={empty.icon} title={empty.title || 'Nothing here yet'} description={empty.description} action={empty.action} compact />}
              </td></tr>
            ) : pageRows.map((r) => {
              const k = rowKey(r);
              return (
                <tr key={k} onClick={onRowClick ? (e) => { if (!e.target.closest('button,a,input,label,select,[role=menu]')) onRowClick(r); } : undefined}
                  className={`group ${picked.has(k) ? 'bg-brand-50' : 'hover:bg-zinc-50'} ${onRowClick ? 'cursor-pointer' : ''}`}>
                  {bulkActions && (
                    <td className="px-3">
                      <input type="checkbox" checked={picked.has(k)} onChange={() => toggle(k)} aria-label="Select row" className="h-4 w-4 rounded border-zinc-300 accent-brand-600" />
                    </td>
                  )}
                  {visible.map((c) => (
                    <td key={c.id} className={`px-3 ${pad} align-middle text-zinc-700 sm:px-4 ${c.align === 'right' ? 'tabular text-right' : ''} ${BELOW[c.hideBelow] || ''} ${c.className || ''}`}>
                      {c.cell(r)}
                    </td>
                  ))}
                  {rowActions && (
                    <td className="px-1 text-right sm:px-3">
                      <RowMenu items={rowActions(r)} name={rowLabel?.(r)} />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {total > size && (
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 px-4 py-2.5 text-[13px] text-zinc-500">
          <span className="tabular">{(current - 1) * size + 1}–{Math.min(current * size, total)} of {total.toLocaleString()}</span>
          <div className="flex items-center gap-1">
            <button type="button" className="btn-ghost btn-sm" onClick={() => goto(current - 1)} disabled={current <= 1} aria-label="Previous page"><ChevronLeft className="h-3.5 w-3.5" /></button>
            <span className="tabular px-2">Page {current} of {pages}</span>
            <button type="button" className="btn-ghost btn-sm" onClick={() => goto(current + 1)} disabled={current >= pages} aria-label="Next page"><ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

function RowMenu({ items, name }) {
  const list = (items || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <Menu label={name ? `Actions for ${name}` : 'Row actions'} width="w-48" trigger={(p) => (
      <button {...p} className="btn-icon" aria-label={name ? `Actions for ${name}` : 'Row actions'}><MoreHorizontal className="h-4 w-4" /></button>
    )}>
      {list.map((it) => <MenuItem key={it.label} icon={it.icon} onSelect={it.onSelect} to={it.to} danger={it.danger} disabled={it.disabled} hint={it.hint}>{it.label}</MenuItem>)}
    </Menu>
  );
}

function ColumnToggle({ on, label, onToggle }) {
  return (
    <div role="menuitemcheckbox" aria-checked={on} tabIndex={-1} onClick={onToggle}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }}
      className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] text-zinc-700 outline-none hover:bg-zinc-100 focus:bg-zinc-100">
      <span className={`flex h-4 w-4 items-center justify-center rounded border ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-zinc-300'}`} aria-hidden="true">
        {on && <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M2.5 6.5l2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>}
      </span>
      {label}
    </div>
  );
}
