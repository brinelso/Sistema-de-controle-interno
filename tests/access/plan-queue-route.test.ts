/**
 * D1 / tarefa 02: permissões da fila "Cards aguardando plano" (offline: sessão, hierarquia e Prisma simulados).
 * A lista de quem passa é escrita à mão a partir da matriz aprovada (decisão 03), não calculada por permissions.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Persona = { id: string; status: 'ATIVO' | 'PENDENTE' | 'INATIVO'; globalRole: 'PRESIDENTE' | 'VICE_PRESIDENTE' | null; departmentCode: string | null; departmentRole: 'GERENTE' | 'ASSESSOR' | null; director?: boolean; sectors: [] };
const p = (id: string, over: Partial<Persona> = {}): Persona => ({ id, status: 'ATIVO', globalRole: null, departmentCode: null, departmentRole: null, sectors: [], ...over });
const PERSONAS: Record<string, Persona> = {
  diretoria: p('diretoria', { director: true }),
  presidente: p('presidente', { globalRole: 'PRESIDENTE' }),
  vice: p('vice', { globalRole: 'VICE_PRESIDENTE' }),
  presDiretoria: p('presDiretoria', { globalRole: 'PRESIDENTE', director: true }),
  gerNeg: p('gerNeg', { departmentCode: 'NEGOCIOS', departmentRole: 'GERENTE' }),
  assNeg: p('assNeg', { departmentCode: 'NEGOCIOS', departmentRole: 'ASSESSOR' }),
  assGente: p('assGente', { departmentCode: 'GENTE', departmentRole: 'ASSESSOR' }),
  pendente: p('pendente', { status: 'PENDENTE', director: true }),
  inativo: p('inativo', { status: 'INATIVO', director: true }),
};
const PASSAM = ['diretoria', 'presidente', 'vice', 'presDiretoria'];

const world = vi.hoisted(() => ({ session: null as string | null, down: false, findMany: 0, calls: [] as string[] }));
vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ auth: async () => (world.session ? { user: { id: world.session } } : null) }));
vi.mock('@/lib/users', async (orig) => ({ ...(await orig<typeof import('@/lib/users')>()), findUserDTO: async (id: string) => (globalThis as any).__pessoas?.[id] ?? null }));
vi.mock('@/lib/org/load', async () => {
  const { OrgUnavailableError } = await import('@/lib/org/errors');
  return {
    loadActorOrgForUnits: async (_db: unknown, actor: any) => {
      if (world.down) throw new OrgUnavailableError();
      return { ...actor, org: { projectAuthority: !!actor.director } };
    },
  };
});
vi.mock('@/lib/prisma', () => {
  const card = { findMany: async () => { world.findMany++; return []; }, count: async () => 0 };
  const commercialEvent = { groupBy: async () => [] };
  return { prisma: { card, commercialEvent } };
});

const dto = (x: Persona) => ({ ...x, name: x.id, email: `${x.id}@scitecjr.com`, avatar: null, cargo: null });
const call = async (quem: string | null, qs = '') => {
  world.session = quem;
  const mod = await import('@/app/api/cards/awaiting-plan/route');
  const res = await mod.GET(new Request(`http://x/api/cards/awaiting-plan${qs}`), { params: {} } as any);
  return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
};

beforeEach(() => {
  (globalThis as any).__pessoas = Object.fromEntries(Object.values(PERSONAS).map((x) => [x.id, dto(x)]));
  world.findMany = 0;
  world.down = false;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('GET /api/cards/awaiting-plan: permissão', () => {
  it.each(PASSAM)('%s recebe 200', async (quem) => {
    const r = await call(quem);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('private, no-store');
    expect(r.body).toEqual({ situacao: 'pendente', items: [], total: 0, hasMore: false });
  });

  it.each(['gerNeg', 'assNeg', 'assGente', 'pendente', 'inativo'])('%s recebe 403 antes de ler Cards', async (quem) => {
    const r = await call(quem);
    expect(r.status).toBe(403);
    expect(world.findMany).toBe(0);
  });

  it('sem sessão: 401', async () => {
    expect((await call(null)).status).toBe(401);
    expect(world.findMany).toBe(0);
  });

  it('hierarquia indisponível: 503', async () => {
    world.down = true;
    expect((await call('diretoria')).status).toBe(503);
    expect(world.findMany).toBe(0);
  });
});

describe('GET /api/cards/awaiting-plan: entrada', () => {
  it.each(['?situacao=pendente', '?situacao=confirmado'])('%s é aceita', async (qs) => {
    expect((await call('diretoria', qs)).status).toBe(200);
  });
  it.each(['?situacao=x', '?situacao=todos'])('%s dá 400', async (qs) => {
    expect((await call('diretoria', qs)).status).toBe(400);
  });
});
