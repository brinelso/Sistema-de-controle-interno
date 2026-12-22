'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/ui/format';
import { paginate, sortRows, type SortState, type SortValue } from '@/lib/ui/table-sort';

export type DetailColumn<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => SortValue;
  align?: 'left' | 'right';
  className?: string;
};

export interface DetailTableProps<T> {
  rows: readonly T[];
  columns: DetailColumn<T>[];
  rowKey: (row: T) => string;
  caption: string;
  pageSize?: number;
  defaultSort?: SortState;
}

export function DetailTable<T>({ rows, columns, rowKey, caption, pageSize = 25, defaultSort }: DetailTableProps<T>) {
  const [sort, setSort] = useState<SortState | null>(defaultSort ?? null);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    const col = sort ? columns.find((c) => c.key === sort.key) : undefined;
    return col?.sortValue && sort ? sortRows(rows, col.sortValue, sort.dir) : rows;
  }, [rows, columns, sort]);
  const view = paginate(sorted, page, pageSize);

  if (rows.length === 0) return null;

  function toggle(key: string) {
    setSort((cur) => (cur?.key === key && cur.dir === 'asc' ? { key, dir: 'desc' } : { key, dir: 'asc' }));
    setPage(1);
  }

  return (
    <div className="space-y-3">
      <Table>
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((c) => {
              const active = sort?.key === c.key ? sort.dir : null;
              const Icon = active === 'asc' ? ArrowUp : active === 'desc' ? ArrowDown : ArrowUpDown;
              const align = c.align === 'right' ? 'text-right' : 'text-left';
              return (
                <TableHead
                  key={c.key}
                  className={cn(align, c.className)}
                  aria-sort={c.sortValue ? (active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : 'none') : undefined}
                >
                  {c.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggle(c.key)}
                      className={cn(
                        'inline-flex min-h-10 items-center gap-1 rounded-control font-medium hover:text-fg',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                        c.align === 'right' && 'flex-row-reverse',
                      )}
                    >
                      {c.header}
                      <Icon aria-hidden className={cn('h-3.5 w-3.5', !active && 'opacity-50')} />
                    </button>
                  ) : (
                    c.header
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {view.items.map((row) => (
            <TableRow key={rowKey(row)}>
              {columns.map((c) => (
                <TableCell key={c.key} className={cn(c.align === 'right' && 'text-right', c.className)}>
                  {c.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
          <span>{`${view.from} a ${view.to} de ${view.total}`}</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={view.page <= 1} onClick={() => setPage(view.page - 1)}>
              Anterior
            </Button>
            <Button variant="secondary" size="sm" disabled={view.page >= view.pageCount} onClick={() => setPage(view.page + 1)}>
              Próxima
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
