export type SortState = { key: string; dir: 'asc' | 'desc' };
export type SortValue = string | number | null;

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

function compare(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

/** Ordena sem mutar a entrada; estável; `null` sempre por último, em qualquer direção. */
export function sortRows<T>(rows: readonly T[], sortValue: (row: T) => SortValue, dir: 'asc' | 'desc'): T[] {
  const sign = dir === 'asc' ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, value: sortValue(row) }))
    .sort((x, y) => {
      if (x.value === null || y.value === null) {
        if (x.value === y.value) return x.index - y.index;
        return x.value === null ? 1 : -1;
      }
      return sign * compare(x.value, y.value) || x.index - y.index;
    })
    .map((e) => e.row);
}

export function paginate<T>(rows: readonly T[], page: number, size: number) {
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (current - 1) * size;
  const items = rows.slice(start, start + size);
  return { items, page: current, pageCount, from: total === 0 ? 0 : start + 1, to: start + items.length, total };
}
