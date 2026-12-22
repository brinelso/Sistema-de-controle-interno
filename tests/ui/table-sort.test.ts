import { describe, expect, it } from 'vitest';
import { paginate, sortRows } from '@/lib/ui/table-sort';

type R = { id: number; v: string | number | null };
const v = (r: R) => r.v;

describe('sortRows', () => {
  it('ordena asc e desc', () => {
    const rows: R[] = [{ id: 1, v: 3 }, { id: 2, v: 1 }, { id: 3, v: 2 }];
    expect(sortRows(rows, v, 'asc').map((r) => r.id)).toEqual([2, 3, 1]);
    expect(sortRows(rows, v, 'desc').map((r) => r.id)).toEqual([1, 3, 2]);
  });
  it('null sempre por último nas duas direções', () => {
    const rows: R[] = [{ id: 1, v: null }, { id: 2, v: 'b' }, { id: 3, v: 'a' }];
    expect(sortRows(rows, v, 'asc').map((r) => r.id)).toEqual([3, 2, 1]);
    expect(sortRows(rows, v, 'desc').map((r) => r.id)).toEqual([2, 3, 1]);
  });
  it('é estável nos empates', () => {
    const rows: R[] = [{ id: 1, v: 1 }, { id: 2, v: 1 }, { id: 3, v: 0 }, { id: 4, v: 1 }];
    expect(sortRows(rows, v, 'asc').map((r) => r.id)).toEqual([3, 1, 2, 4]);
    expect(sortRows(rows, v, 'desc').map((r) => r.id)).toEqual([1, 2, 4, 3]);
  });
  it('números em texto: Etapa 2 antes de Etapa 10', () => {
    const rows: R[] = [{ id: 1, v: 'Etapa 10' }, { id: 2, v: 'Etapa 2' }];
    expect(sortRows(rows, v, 'asc').map((r) => r.id)).toEqual([2, 1]);
  });
  it('não muta a entrada', () => {
    const rows: R[] = [{ id: 1, v: 2 }, { id: 2, v: 1 }];
    const copy = [...rows];
    sortRows(rows, v, 'asc');
    expect(rows).toEqual(copy);
  });
  it('500 linhas em menos de 50 ms', () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({ id: i, v: `Item ${(i * 7919) % 500}` }));
    const t = performance.now();
    sortRows(rows, v, 'asc');
    expect(performance.now() - t).toBeLessThan(50);
  });
});

describe('paginate', () => {
  const mk = (n: number) => Array.from({ length: n }, (_, i) => i);
  it('0 linhas', () => {
    expect(paginate([], 1, 25)).toEqual({ items: [], page: 1, pageCount: 1, from: 0, to: 0, total: 0 });
  });
  it('25 linhas: uma página', () => {
    const p = paginate(mk(25), 1, 25);
    expect(p).toMatchObject({ pageCount: 1, from: 1, to: 25, total: 25 });
  });
  it('26 linhas: duas páginas', () => {
    const p = paginate(mk(26), 2, 25);
    expect(p).toMatchObject({ items: [25], page: 2, pageCount: 2, from: 26, to: 26 });
  });
  it('60 linhas e página fora do limite', () => {
    expect(paginate(mk(60), 99, 25)).toMatchObject({ page: 3, pageCount: 3, from: 51, to: 60 });
    expect(paginate(mk(60), -4, 25)).toMatchObject({ page: 1, from: 1, to: 25 });
  });
});
