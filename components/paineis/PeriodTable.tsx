import React from 'react';
import { formatInt } from '@/lib/dashboards/format';
import { cn } from '@/lib/ui/format';
import { FOCUS_RING } from '@/components/dashboards/DashboardSection';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface PeriodRow {
  key: string;
  /** "Semana de 24/09 a 30/09/2026" */
  label: string;
  values: Record<string, number>;
}

type ColTone = 'success' | 'danger' | 'brand';
const TONE: Record<ColTone, string> = { success: 'text-success-soft', danger: 'text-danger-soft', brand: 'text-primary-soft' };

/** Totais por período em tabela: valores exatos, acumulado opcional e total no rodapé; valores > 0 abrem o recorte pelo teclado. */
export function PeriodTable({
  caption,
  periodHeader,
  columns,
  rows,
  cumulative,
  selected,
  onSelect,
}: {
  caption: string;
  periodHeader: 'Semana' | 'Mês' | 'Período';
  columns: { key: string; header: string; tone?: ColTone }[];
  rows: PeriodRow[];
  cumulative?: { key: string; header: string };
  selected?: { row: string; column?: string } | null;
  onSelect?: (row: string, column: string) => void;
}) {
  const total = (k: string) => rows.reduce((s, r) => s + (r.values[k] ?? 0), 0);
  let run = 0;
  const acc = cumulative ? rows.map((r) => (run += r.values[cumulative.key] ?? 0)) : [];
  return (
    <Table>
      <TableCaption className="mb-2 mt-0 text-left text-xs text-fg-muted [caption-side:top]">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{periodHeader}</TableHead>
          {columns.map((c) => (
            <TableHead key={c.key} className="text-right">{c.header}</TableHead>
          ))}
          {cumulative ? <TableHead className="text-right">{cumulative.header}</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={r.key}>
            <TableCell className="text-fg">{r.label}</TableCell>
            {columns.map((c) => {
              const v = r.values[c.key] ?? 0;
              const tone = c.tone ? TONE[c.tone] : 'text-fg';
              return (
                <TableCell key={c.key} className={cn('text-right tabular-nums', tone)}>
                  {onSelect && v > 0 ? (
                    <button
                      type="button"
                      aria-pressed={selected?.row === r.key && (selected.column === undefined || selected.column === c.key)}
                      aria-label={`${formatInt(v)} ${c.header.toLowerCase()} em ${r.label}`}
                      onClick={() => onSelect(r.key, c.key)}
                      className={cn('min-w-8 rounded-control px-2 py-0.5 font-medium hover:bg-surface-hover aria-pressed:bg-primary-subtle', FOCUS_RING)}
                    >
                      {formatInt(v)}
                    </button>
                  ) : (
                    formatInt(v)
                  )}
                </TableCell>
              );
            })}
            {cumulative ? <TableCell className="text-right tabular-nums text-fg-muted">{formatInt(acc[i])}</TableCell> : null}
          </TableRow>
        ))}
      </TableBody>
      <tfoot className="border-t border-border">
        <TableRow>
          <TableCell className="font-semibold text-fg">Total</TableCell>
          {columns.map((c) => (
            <TableCell key={c.key} className={cn('text-right font-semibold tabular-nums', c.tone ? TONE[c.tone] : 'text-fg')}>{formatInt(total(c.key))}</TableCell>
          ))}
          {cumulative ? <TableCell className="text-right font-semibold tabular-nums text-fg-muted">{formatInt(run)}</TableCell> : null}
        </TableRow>
      </tfoot>
    </Table>
  );
}
