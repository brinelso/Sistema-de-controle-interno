/**
 * B1 (tarefa 01): POST /api/tools/leads/[id]/convert é idempotente e atômico.
 * Offline: sessão, Prisma e transação simulados (rollback = descartar as escritas da transação).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const world = vi.hoisted(() => ({
  lead: null as any,
  relead: null as any,
  lockCount: 1,
  createThrows: false,
  writes: [] as string[],
}));

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ auth: async () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/users', () => ({
  findUserDTO: async () => ({
    id: 'u1', name: 'Ana', email: 'a@scitecjr.com', status: 'ATIVO', globalRole: null,
    departmentCode: 'NEGOCIOS', departmentRole: 'ASSESSOR', sectors: [],
  }),
}));
vi.mock('@/lib/leads/negocios-actor', () => ({ withNegociosOrg: async (a: unknown) => a }));
vi.mock('@/lib/leads/guards', () => ({ assertLeadAssigneeChange: async () => undefined }));
vi.mock('@/lib/units', () => ({
  findSalesPipe: async () => ({ id: 'pipe1', phases: [{ id: 'reu', name: 'Reunião marcada', stageType: 'REUNIAO_MARCADA', fields: [] }] }),
}));
vi.mock('@/lib/prisma', () => {
  let reads = 0;
  const make = (buf: string[]): any => ({
    prospectLead: {
      findUnique: async () => {
        reads += 1;
        return reads === 1 || !world.relead ? world.lead : world.relead;
      },
      updateMany: async () => { buf.push('lead.lock'); return { count: world.lockCount }; },
      update: async () => { buf.push('lead.update'); return { id: 'l1', status: 'CONVERTED_TO_PIPE', pipeCardId: 'c1' }; },
    },
    card: {
      findFirst: async () => null,
      create: async () => {
        if (world.createThrows) throw new Error('falha no create');
        buf.push('card.create');
        return { id: 'c1' };
      },
    },
  });
  const prisma: any = {
    ...make(world.writes),
    $transaction: async (fn: (tx: any) => Promise<unknown>) => {
      const buf: string[] = [];
      const out = await fn(make(buf));
      world.writes.push(...buf); // commit; se fn lançar, o buffer é descartado (rollback)
      return out;
    },
    __resetReads: () => { reads = 0; },
  };
  return { prisma };
});

const baseLead = { id: 'l1', companyName: 'Acme', status: 'PENDING', pipeCardId: null, assignedTo: 'u1', actionPlan: 'x', notes: null, segment: null, contactName: null, contactInfo: null };

async function converter() {
  const { prisma } = await import('@/lib/prisma');
  (prisma as any).__resetReads();
  const { POST } = await import('@/app/api/tools/leads/[id]/convert/route');
  const res = await POST(new Request('http://x/api/tools/leads/l1/convert', { method: 'POST', body: '{}' }), { params: { id: 'l1' } });
  return { status: res.status, body: (await res.json()) as any };
}

beforeEach(() => {
  world.lead = { ...baseLead };
  world.relead = null;
  world.lockCount = 1;
  world.createThrows = false;
  world.writes = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('conversão de lead idempotente e atômica', () => {
  it('(i) lead já convertido: 400 com o cardId existente e nenhuma escrita', async () => {
    world.lead = { ...baseLead, status: 'CONVERTED_TO_PIPE', pipeCardId: 'c-old' };
    const r = await converter();
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ error: 'Este lead já foi convertido em um card do funil.', cardId: 'c-old' });
    expect(world.writes).toEqual([]);
  });

  it('(ii) perdeu a corrida (updateMany count 0): 400 com o cardId relido e sem criar Card', async () => {
    world.lockCount = 0;
    world.relead = { ...baseLead, status: 'CONVERTED_TO_PIPE', pipeCardId: 'c-winner' };
    const r = await converter();
    expect(r.status).toBe(400);
    expect(r.body.cardId).toBe('c-winner');
    expect(world.writes).not.toContain('card.create');
  });

  it('(iii) card.create lança: nada é confirmado (lead não fica convertido)', async () => {
    world.createThrows = true;
    const r = await converter();
    expect(r.status).toBe(500);
    expect(world.writes).toEqual([]);
  });

  it('caminho feliz: trava, cria o Card e atualiza o lead na mesma transação', async () => {
    const r = await converter();
    expect(r.status).toBe(200);
    expect(world.writes).toEqual(['lead.lock', 'card.create', 'lead.update']);
  });
});
