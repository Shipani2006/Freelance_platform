import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { SkeletonTable } from './Skeleton.jsx';
import { EmptyBlock, ErrorBlock } from './Blocks.jsx';

/**
 * Table with sortable headers, optional row selection, and built-in loading / error / empty states.
 * columns: [{ key, header, render?(row), sortable?, align?, className?, hideBelow?: 'sm'|'md'|'lg' }]
 * sort: { key, dir: 'asc'|'desc' } controlled by the parent (works for client or server sorting).
 */
export default function DataTable({
  columns, rows, rowKey = 'id', loading, error, onRetry, empty, sort, onSort,
  selectable = false, selected = [], onSelect, onRowClick, rowClass,
}) {
  if (loading && !rows?.length) return <SkeletonTable cols={Math.min(columns.length, 6)} />;
  if (error) return <ErrorBlock message={error} onRetry={onRetry} />;
  if (!rows?.length) return empty || <EmptyBlock title="Nothing to show" message="Try changing the filters." />;

  const ids = rows.map((r) => r[rowKey]);
  const allOn = selectable && ids.length > 0 && ids.every((id) => selected.includes(id));
  const toggleAll = () => onSelect?.(allOn ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]);
  const toggle = (id) => onSelect?.(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const hide = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };

  const header = (c) => {
    if (!c.sortable || !onSort) return c.header;
    const active = sort?.key === c.key;
    const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <button type="button" onClick={() => onSort({ key: c.key, dir: active && sort.dir === 'desc' ? 'asc' : 'desc' })}
        className={`inline-flex items-center gap-1 uppercase tracking-wide hover:text-slate-800 ${active ? 'text-slate-800' : ''}`}
        aria-label={`Sort by ${c.header}`}>
        {c.header}<Icon className="h-3 w-3" />
      </button>
    );
  };

  return (
    <div className={`overflow-x-auto ${loading ? 'opacity-60 transition-opacity' : ''}`}>
      <table className="table-base">
        <thead>
          <tr>
            {selectable && <th className="w-10"><input type="checkbox" className="rounded border-slate-300" checked={allOn} onChange={toggleAll} aria-label="Select all rows" /></th>}
            {columns.map((c) => (
              <th key={c.key} className={`${c.align === 'right' ? 'text-right' : ''} ${c.hideBelow ? hide[c.hideBelow] : ''}`} aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                {header(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((r) => {
            const id = r[rowKey];
            const on = selected.includes(id);
            return (
              <tr key={id} onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={`${onRowClick ? 'cursor-pointer' : ''} ${on ? 'bg-navy-50/60' : 'hover:bg-slate-50'} ${rowClass?.(r) || ''}`}>
                {selectable && (
                  <td onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" className="rounded border-slate-300" checked={on} onChange={() => toggle(id)} aria-label={`Select row ${id}`} />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} className={`${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.hideBelow ? hide[c.hideBelow] : ''} ${c.className || ''}`}>
                    {c.render ? c.render(r) : r[c.key] ?? '—'}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Sort rows on the client. */
export function sortRows(rows = [], sort, accessors = {}) {
  if (!sort?.key) return rows;
  const get = accessors[sort.key] || ((r) => r[sort.key]);
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = get(a); const y = get(b);
    if (x === y) return 0;
    if (x === null || x === undefined) return 1;
    if (y === null || y === undefined) return -1;
    const nx = Number(x); const ny = Number(y);
    if (!Number.isNaN(nx) && !Number.isNaN(ny) && typeof x !== 'boolean') return (nx - ny) * dir;
    return String(x).localeCompare(String(y)) * dir;
  });
}

/** Sticky bar shown while rows are selected. */
export function BulkBar({ count, onClear, children }) {
  if (!count) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-navy-100 bg-navy-50 px-4 py-2.5 text-sm">
      <span className="font-semibold text-navy-800">{count} selected</span>
      <div className="flex flex-wrap gap-2">{children}</div>
      <button type="button" onClick={onClear} className="ml-auto text-xs font-medium text-slate-500 hover:text-slate-800">Clear selection</button>
    </div>
  );
}
