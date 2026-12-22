import React from 'react';
import { Filter } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { FilterChip } from '@/lib/paineis/filter-chips';
import type { FilterKey } from '@/lib/paineis/query-edit';
import { ActiveFilters } from './ActiveFilters';

/** Barra de filtros comum às visões: selects (children), resumo do período e chips removíveis. */
export function FilterBar({
  summary,
  children,
  chips,
  onRemove,
  onClear,
}: {
  summary?: string;
  children: React.ReactNode;
  chips: readonly FilterChip[];
  onRemove: (key: FilterKey) => void;
  onClear: () => void;
}) {
  return (
    <section aria-label="Filtros">
      <Card className="space-y-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-fg-muted">
            <Filter className="h-3.5 w-3.5 text-primary-soft" aria-hidden="true" />
            Filtros
          </div>
          {summary ? <p className="text-xs text-fg-muted">{summary}</p> : null}
        </div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">{children}</div>
        <ActiveFilters chips={chips} onRemove={onRemove} onClear={onClear} />
      </Card>
    </section>
  );
}
