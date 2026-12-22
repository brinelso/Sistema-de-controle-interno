'use client';
import React, { useState } from 'react';
import { Filter } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/card';
import { Drawer } from '@/components/ui/Drawer';
import type { FilterChip } from '@/lib/paineis/filter-chips';
import type { FilterKey } from '@/lib/paineis/query-edit';
import { ActiveFilters } from './ActiveFilters';
import { FOCUS_RING } from '@/components/dashboards/DashboardSection';

/**
 * Barra de filtros comum às visões: período (opcional), selects (children), resumo do período e chips removíveis.
 * Abaixo de `sm` os selects saem da barra e abrem num Drawer pelo botão "Filtros (n)".
 */
export function FilterBar({
  summary,
  period,
  children,
  chips,
  onRemove,
  onClear,
}: {
  summary?: string;
  period?: React.ReactNode;
  children?: React.ReactNode;
  chips: readonly FilterChip[];
  onRemove: (key: FilterKey) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const hasFilters = React.Children.count(children) > 0;
  return (
    <section aria-label="Filtros">
      <Card className="space-y-1 p-2.5 sm:space-y-2 sm:p-3">
        <div className="flex flex-wrap items-end gap-3">
          {period ? <div className="max-sm:contents">{period}</div> : null}
          {hasFilters ? (
            <>
              <div className="hidden sm:contents">
                {period ? null : (
                  <div className="flex items-center gap-2 self-center text-xs font-semibold uppercase tracking-wide text-fg-muted">
                    <Filter className="h-3.5 w-3.5 text-primary-soft" aria-hidden="true" />
                    Filtros
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:flex-1">{children}</div>
              </div>
              <Button
                variant="secondary"
                icon={Filter}
                className={`min-h-10 sm:hidden max-sm:order-2 ${FOCUS_RING}`}
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => setOpen(true)}
              >
                Filtros{chips.length > 0 ? ` (${chips.length})` : ''}
              </Button>
            </>
          ) : null}
          {summary ? <p className="ml-auto hidden self-center text-xs text-fg-muted sm:block">{summary}</p> : null}
        </div>
        <ActiveFilters chips={chips} onRemove={onRemove} onClear={onClear} />
      </Card>
      {open && hasFilters ? (
        <Drawer
          onClose={() => setOpen(false)}
          title="Filtros"
          footer={
            <>
              {chips.length > 0 ? (
                <Button variant="ghost" onClick={onClear}>
                  Limpar filtros
                </Button>
              ) : null}
              <Button onClick={() => setOpen(false)}>Concluir</Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 overflow-y-auto px-5 py-4">{children}</div>
        </Drawer>
      ) : null}
    </section>
  );
}
