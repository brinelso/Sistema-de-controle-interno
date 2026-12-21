/**
 * Fila "Cards aguardando plano" (D1, decisão 03): Cards ativos em Proposta (RP) do funil de Negócios, com plano
 * ausente/rascunho (`pendente`) ou confirmado (`confirmado`). Só lê o mínimo para a lista: nada de valores,
 * contatos, descrição nem anexos.
 */
import 'server-only';
import type { Prisma, PrismaClient } from '@prisma/client';
import { COMMERCIAL_CONFIG } from '@/lib/commercial/config';
import { saoPauloDayKey } from '@/lib/dashboards/period';

export type PlanQueueSituacao = 'pendente' | 'confirmado';
export type PlanQueueItem = {
  cardId: string;
  title: string;
  client: string | null;
  assigneeName: string | null;
  phaseName: string;
  enteredStageAt: string;
  daysInStage: number;
  plan: { state: 'AUSENTE' | 'RASCUNHO' | 'CONFIRMADO'; units: number; generalDueDate: string | null };
};
export type PlanQueueResponse = { situacao: PlanQueueSituacao; items: PlanQueueItem[]; total: number; hasMore: boolean };

export const PLAN_QUEUE_LIMIT = 100;
const CLIENT_FIELD = 'company_name';

const select = {
  id: true,
  title: true,
  createdAt: true,
  phaseId: true,
  phase: { select: { name: true } },
  assignee: { select: { name: true } },
  projectPlan: { select: { confirmed: true, generalDueDate: true, _count: { select: { units: true } } } },
  values: { where: { field: { name: CLIENT_FIELD } }, select: { value: true } },
} satisfies Prisma.CardSelect;
export type PlanQueueRow = Prisma.CardGetPayload<{ select: typeof select }>;

const DAY_MS = 86_400_000;
function dayNumber(instant: Date): number {
  return Date.parse(`${saoPauloDayKey(instant)}T00:00:00Z`) / DAY_MS;
}

/** Monta o item da lista. `enteredAt` null: usa a criação do Card. */
export function toPlanQueueItem(row: PlanQueueRow, enteredAt: Date | null, now: Date): PlanQueueItem {
  const entered = enteredAt ?? row.createdAt;
  const plan = row.projectPlan;
  const client = row.values[0]?.value?.trim();
  return {
    cardId: row.id,
    title: row.title,
    client: client ? client : null,
    assigneeName: row.assignee?.name ?? null,
    phaseName: row.phase.name,
    enteredStageAt: entered.toISOString(),
    daysInStage: Math.max(0, dayNumber(now) - dayNumber(entered)),
    plan: {
      state: !plan ? 'AUSENTE' : plan.confirmed ? 'CONFIRMADO' : 'RASCUNHO',
      units: plan?._count.units ?? 0,
      generalDueDate: plan?.generalDueDate?.toISOString().slice(0, 10) ?? null,
    },
  };
}

export async function loadPlanQueue(db: PrismaClient, input: { situacao: PlanQueueSituacao; now?: Date }): Promise<PlanQueueResponse> {
  const now = input.now ?? new Date();
  const where: Prisma.CardWhereInput = {
    cancelledAt: null,
    phase: { stageType: 'RP', pipe: { unit: { code: COMMERCIAL_CONFIG.salesUnitCode } } },
    ...(input.situacao === 'confirmado' ? { projectPlan: { confirmed: true } } : { OR: [{ projectPlan: null }, { projectPlan: { confirmed: false } }] }),
  };
  const [rows, total] = await Promise.all([
    db.card.findMany({ where, select, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: PLAN_QUEUE_LIMIT + 1 }),
    db.card.count({ where }),
  ]);
  const page = rows.slice(0, PLAN_QUEUE_LIMIT);
  const entries = page.length
    ? await db.commercialEvent.groupBy({ by: ['cardId', 'toPhaseId'], where: { cardId: { in: page.map((r) => r.id) } }, _max: { occurredAt: true } })
    : [];
  const entered = new Map(entries.map((e) => [`${e.cardId}:${e.toPhaseId}`, e._max.occurredAt]));
  return {
    situacao: input.situacao,
    items: page.map((row) => toPlanQueueItem(row, entered.get(`${row.id}:${row.phaseId}`) ?? null, now)),
    total,
    hasMore: rows.length > PLAN_QUEUE_LIMIT,
  };
}
