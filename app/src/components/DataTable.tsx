import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search, Inbox } from "lucide-react";
import { cx } from "./ui";

export type Col<T> = {
  key: string;
  header: React.ReactNode;
  cell: (r: T) => React.ReactNode;
  /** Return a value to make the column sortable. */
  sort?: (r: T) => string | number;
  className?: string;
  thClassName?: string;
};

/**
 * Table with optional text search, column sort, sticky header and its own horizontal scroll.
 * Search and sort only reorder or hide rows on screen; the underlying data is unchanged.
 */
export function DataTable<T>({ cols, rows, rowKey, onRowClick, rowTestId, selected, rowClassName, search, searchLabel = "Search", toolbar, empty = "No rows match.", testId, maxHeight, initialSort }: {
  cols: Col<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void; rowTestId?: (r: T) => string | undefined; selected?: string | null;
  rowClassName?: (r: T) => string | false | undefined; search?: (r: T) => string; searchLabel?: string; toolbar?: React.ReactNode; empty?: React.ReactNode; testId?: string; maxHeight?: string; initialSort?: { key: string; dir: 1 | -1 };
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(initialSort || null);
  const shown = useMemo(() => {
    let out = rows;
    if (search && q.trim()) { const n = q.trim().toLowerCase(); out = out.filter((r) => search(r).toLowerCase().includes(n)); }
    const c = sort && cols.find((x) => x.key === sort.key);
    if (c && c.sort) { const f = c.sort; out = out.map((r, i) => ({ r, i })).sort((a, b) => { const x = f(a.r), y = f(b.r); return (x < y ? -1 : x > y ? 1 : a.i - b.i) * sort!.dir; }).map((x) => x.r); }
    return out;
  }, [rows, q, sort, cols, search]);
  const hasBar = !!search || !!toolbar;
  return (
    <div className="min-w-0">
      {hasBar && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-line">
          {search && (
            <label className="relative flex-1 min-w-[180px] max-w-[340px]">
              <span className="sr-only">{searchLabel}</span>
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchLabel} className="field w-full pl-8 py-1" />
            </label>
          )}
          {toolbar}
          {search && <span className="ml-auto text-[12px] text-ink-muted num" aria-live="polite">{shown.length === rows.length ? `${rows.length} rows` : `${shown.length} of ${rows.length} rows`}</span>}
        </div>
      )}
      <div tabIndex={0} className={cx("scroll-x", maxHeight && "overflow-y-auto")} style={maxHeight ? { maxHeight } : undefined}>
        <table className="tbl" data-testid={testId}>
          <thead className="sticky-head">
            <tr>{cols.map((c) => (
              <th key={c.key} className={c.thClassName} aria-sort={sort && sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined} scope="col">
                {c.sort ? (
                  <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-ink" onClick={() => setSort((s) => (s && s.key === c.key ? (s.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }))}>
                    {c.header}{sort && sort.key === c.key ? (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ArrowUpDown size={11} className="opacity-40" />}
                  </button>
                ) : c.header}
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr><td colSpan={cols.length}><div className="flex items-center justify-center gap-2 py-6 text-ink-muted"><Inbox size={16} aria-hidden />{empty}</div></td></tr>
            ) : shown.map((r) => {
              const k = rowKey(r);
              return (
                <tr key={k} data-testid={rowTestId?.(r)} className={cx(onRowClick && "clickable", selected === k && "selected", rowClassName?.(r))}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  onKeyDown={onRowClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onRowClick(r); } } : undefined}
                  tabIndex={onRowClick ? 0 : undefined} aria-selected={onRowClick ? selected === k : undefined}>
                  {cols.map((c) => <td key={c.key} className={c.className}>{c.cell(r)}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
