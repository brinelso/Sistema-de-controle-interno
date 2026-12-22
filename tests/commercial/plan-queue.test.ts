import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { loadPlanQueue, toPlanQueueItem, PLAN_QUEUE_LIMIT, type PlanQueueRow } from '@/lib/commercial/plan-queue';

const NOW = new Date('2026-05-10T15:00:00Z');
const CREATED = new Date('2026-05-01T15:00:00Z');

function row(over: Partial<PlanQueueRow> = {}, id = 'c1'): PlanQueueRow {
  return {
    id,
    title: 'Proposta',
    createdAt: CREATED,
    phaseId: 'ph1',
    phase: { name: 'Proposta' },
    assignee: null,
    projectPlan: null,
    values: [],
    ...over,
  } as PlanQueueRow;
}

describe('toPlanQueueItem: client', () => {
  it('client preenchido vem sem espaços nas pontas', () => {
    expect(toPlanQueueItem(row({ values: [{ value: '  ACME  ' }] }), null, NOW).client).toBe('ACME');
  });
  it('client vazio ou só espaços vira null', () => {
    expect(toPlanQueueItem(row({ values: [] }), null, NOW).client).toBeNull();
    expect(toPlanQueueItem(row({ values: [{ value: '   ' }] }), null, NOW).client).toBeNull();
  });
  it('enteredAt nulo usa createdAt', () => {
    const item = toPlanQueueItem(row(), null, NOW);
    expect(item.enteredStageAt).toBe(CREATED.toISOString());
    expect(item.daysInStage).toBe(9);
  });
  it('estados do plano', () => {
    const st = (projectPlan: any) => toPlanQueueItem(row({ projectPlan }), null, NOW).plan.state;
    expect(st(null)).toBe('AUSENTE');
    expect(st({ confirmed: false, generalDueDate: null, _count: { units: 0 } })).toBe('RASCUNHO');
    expect(st({ confirmed: true, generalDueDate: null, _count: { units: 2 } })).toBe('CONFIRMADO');
  });
});

function fakeDb(rows: PlanQueueRow[], count: number) {
  const findMany = vi.fn(async () => rows);
  const groupBy = vi.fn(async () => []);
  return { db: { card: { findMany, count: vi.fn(async () => count) }, commercialEvent: { groupBy } } as any, findMany, groupBy };
}
const many = (n: number) => Array.from({ length: n }, (_, i) => row({}, `c${i}`));

describe('loadPlanQueue: teto', () => {
  it('101 linhas: devolve 100, hasMore e total', async () => {
    const { db, findMany } = fakeDb(many(101), 130);
    const r = await loadPlanQueue(db, { situacao: 'pendente', now: NOW });
    expect(PLAN_QUEUE_LIMIT).toBe(100);
    expect(r.items).toHaveLength(100);
    expect(r.hasMore).toBe(true);
    expect(r.total).toBe(130);
    expect((findMany.mock.calls[0] as any)[0].take).toBe(101);
  });
  it('100 linhas: hasMore false', async () => {
    const { db } = fakeDb(many(100), 100);
    const r = await loadPlanQueue(db, { situacao: 'pendente', now: NOW });
    expect(r.items).toHaveLength(100);
    expect(r.hasMore).toBe(false);
  });
  it('0 linhas: não chama groupBy', async () => {
    const { db, groupBy } = fakeDb([], 0);
    const r = await loadPlanQueue(db, { situacao: 'pendente', now: NOW });
    expect(r.items).toEqual([]);
    expect(groupBy).not.toHaveBeenCalled();
  });
});

describe('loadPlanQueue: situacao', () => {
  it('confirmado filtra projectPlan.confirmed', async () => {
    const { db, findMany } = fakeDb([], 0);
    await loadPlanQueue(db, { situacao: 'confirmado', now: NOW });
    const where = (findMany.mock.calls[0] as any)[0].where;
    expect(where.projectPlan).toEqual({ confirmed: true });
    expect(where.OR).toBeUndefined();
  });
  it('pendente usa OR (sem plano ou não confirmado)', async () => {
    const { db, findMany } = fakeDb([], 0);
    await loadPlanQueue(db, { situacao: 'pendente', now: NOW });
    const where = (findMany.mock.calls[0] as any)[0].where;
    expect(where.OR).toEqual([{ projectPlan: null }, { projectPlan: { confirmed: false } }]);
    expect(where.projectPlan).toBeUndefined();
  });
});
