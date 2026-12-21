/**
 * D1 / tarefa 02: fila "Cards aguardando plano", reconfirmação do plano e permissões por perfil com Postgres real.
 * Pulado sem `RUN_DB_TESTS=1` + `TEST_DATABASE_URL` (banco `*_test`); rode só com `npm run test:int`.
 * Todos os ids criados começam por um prefixo único, apagado no início e no fim. Os Cards do teste são localizados
 * pelo id (o banco pode ter outros Cards em RP, como a demo).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import {
  RUN_INTEGRATION,
  assertTestDatabase,
  at,
  callRoute,
  cleanupCommercial,
  createFixtures,
  loadRepository,
  openCommercialDb,
  uniquePrefix,
  type FunnelFixture,
  type Fixtures,
  type UserFixture,
} from './support';

vi.mock('server-only', () => ({}));
vi.mock('@/auth', async () => (await import('./support')).authModuleMock());

type PlanUnit = { unitCode: string; order: number; plannedSize?: number; dueDate?: string };
const units = (): PlanUnit[] => [
  { unitCode: 'TEC_SOFTWARE', order: 1, plannedSize: 3, dueDate: '2030-04-10' },
  { unitCode: 'DESIGN_CONCEPCAO', order: 2, plannedSize: 2, dueDate: '2030-04-20' },
];
const ITEM_KEYS = ['assigneeName', 'cardId', 'client', 'daysInStage', 'enteredStageAt', 'phaseName', 'plan', 'title'];

describe.skipIf(!RUN_INTEGRATION)('D1: fila de Cards aguardando plano (Postgres)', () => {
  const prefix = uniquePrefix('pq');
  let db: PrismaClient;
  let fx: Fixtures;
  let funnel: FunnelFixture;
  let other: FunnelFixture;
  let pres: UserFixture;
  let vice: UserFixture;
  let director: UserFixture;
  let director2: UserFixture;
  let presDirector: UserFixture;
  let assessor: UserFixture;
  let outsider: UserFixture;
  let pendente: UserFixture;
  let inativo: UserFixture;
  let repo: Awaited<ReturnType<typeof loadRepository>>;
  let queue: any;
  let plan: any;
  let commercial: any;
  let cards: Record<string, string>;

  const getQueue = (who: string | null, situacao?: string) =>
    callRoute(who, queue.GET, { method: 'GET', path: `/api/cards/awaiting-plan${situacao ? `?situacao=${situacao}` : ''}` });
  const mine = (body: any) => (body.items as any[]).filter((i) => Object.values(cards).includes(i.cardId)).map((i) => i.cardId);
  const savePlan = (who: string | null, cardId: string, confirm: boolean) =>
    callRoute(who, plan.PATCH, { method: 'PATCH', params: { id: cardId }, json: { generalDueDate: '2030-04-30', units: units(), confirm } });
  const events = (cardId: string) => db.commercialEvent.findMany({ where: { cardId, type: 'PLAN_CONFIRMED' }, orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }] });

  beforeAll(async () => {
    assertTestDatabase(process.env.TEST_DATABASE_URL, 'fila de planos');
    ({ db } = await openCommercialDb());
    fx = createFixtures(db, prefix);
    await cleanupCommercial(db, prefix);
    repo = await loadRepository();
    queue = await import('@/app/api/cards/awaiting-plan/route');
    plan = await import('@/app/api/cards/[id]/project-plan/route');
    commercial = await import('@/app/api/cards/[id]/commercial/route');
    pres = await fx.user('PRESIDENTE', { name: 'Presidente' });
    vice = await fx.user('VICE', { name: 'Vice' });
    director = await fx.user('DIRETORIA_PROJETOS', { name: 'Diretora A' });
    director2 = await fx.user('DIRETORIA_PROJETOS', { name: 'Diretor B' });
    assessor = await fx.user('ASSESSOR', { name: 'Assessor Negócios' });
    outsider = await fx.user('ASSESSOR', { name: 'Assessor Gente', unitCode: 'GENTE' });
    presDirector = await fx.user('PRESIDENTE', { name: 'Presidente e Diretor' });
    const role = await db.orgRole.findUniqueOrThrow({ where: { code: 'DIRETORIA_PROJETOS' }, select: { id: true } });
    await db.orgRoleHolder.create({ data: { roleId: role.id, userId: presDirector.id, grantedById: pres.id } });
    pendente = { id: `${prefix}pend`, name: 'Pendente', email: `${prefix}pend@commercial-int.test` };
    inativo = { id: `${prefix}inat`, name: 'Inativo', email: `${prefix}inat@commercial-int.test` };
    await db.user.create({ data: { ...pendente, status: 'PENDENTE' } });
    await db.user.create({ data: { ...inativo, status: 'INATIVO' } });
    funnel = await fx.funnel();
    other = await fx.funnel({ unitCode: 'GENTE' });

    const rpAusente = await fx.card(funnel, 'RP', { title: 'RP sem plano' });
    const rpRascunho = await fx.card(funnel, 'RP', { title: 'RP rascunho' });
    await fx.plan(rpRascunho.id, director, { confirmed: false });
    const rpConfirmado = await fx.card(funnel, 'RP', { title: 'RP confirmado' });
    await fx.plan(rpConfirmado.id, director, { confirmed: true });
    const rpOutra = await fx.card(other, 'RP', { title: 'RP outra unidade' });
    await fx.plan(rpOutra.id, director, { confirmed: true });
    const rd = await fx.card(funnel, 'RD', { title: 'RD' });
    const ganho = await fx.card(funnel, 'GANHO', { title: 'Ganho' });
    const perdido = await fx.card(funnel, 'PERDIDO', { title: 'Perdido' });
    const cancelado = await fx.card(funnel, 'RP', { title: 'RP cancelado' });
    await db.card.update({ where: { id: cancelado.id }, data: { cancelledAt: at(1) } });
    const reconf = await fx.card(funnel, 'RP', { title: 'Reconfirmação' });
    const perm = await fx.card(funnel, 'RP', { title: 'Permissões' });
    cards = { rpAusente: rpAusente.id, rpRascunho: rpRascunho.id, rpConfirmado: rpConfirmado.id, rpOutra: rpOutra.id, rd: rd.id, ganho: ganho.id, perdido: perdido.id, cancelado: cancelado.id, reconf: reconf.id, perm: perm.id };
  }, 300_000);

  afterAll(async () => {
    if (!db) return;
    await cleanupCommercial(db, prefix);
    await db.$disconnect();
  }, 60_000);

  describe('quais Cards entram', () => {
    it('pendente: só RP ativo de Negócios sem plano ou em rascunho', async () => {
      const r = await getQueue(director.id);
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      expect(r.body.situacao).toBe('pendente');
      expect(mine(r.body).sort()).toEqual([cards.rpAusente, cards.rpRascunho, cards.reconf, cards.perm].sort());
      expect(r.body.total).toBeGreaterThanOrEqual(mine(r.body).length);
      if (!r.body.hasMore) expect(r.body.total).toBe(r.body.items.length);
    });

    it('confirmado: só RP ativo de Negócios com plano confirmado', async () => {
      const r = await getQueue(director.id, 'confirmado');
      expect(r.status).toBe(200);
      expect(mine(r.body)).toEqual([cards.rpConfirmado]);
    });

    it('o item tem exatamente as chaves do contrato (sem valores, contato nem descrição)', async () => {
      const r = await getQueue(pres.id);
      const item = r.body.items.find((i: any) => i.cardId === cards.rpRascunho);
      expect(Object.keys(item).sort()).toEqual(ITEM_KEYS);
      expect(Object.keys(item.plan).sort()).toEqual(['generalDueDate', 'state', 'units']);
      expect(item.plan).toEqual({ state: 'RASCUNHO', units: 2, generalDueDate: '2030-04-30' });
      expect(item.phaseName).toBe('Reunião de proposta');
      expect(item.daysInStage).toBeGreaterThanOrEqual(0);
      const sem = r.body.items.find((i: any) => i.cardId === cards.rpAusente);
      expect(sem.plan).toEqual({ state: 'AUSENTE', units: 0, generalDueDate: null });
      expect(sem.client).toBeNull();
      expect(JSON.stringify(r.body)).not.toMatch(/originalProposalValue|finalNegotiatedValue|description/);
    });
  });

  describe('reconfirmação do plano (contrato de saveProjectPlan)', () => {
    it('confirmar tira da fila pendente; editar volta a rascunho sem evento; confirmar de novo registra quem e quando', async () => {
      const id = cards.reconf;
      const t1 = at(10);
      await repo.saveProjectPlan({ cardId: id, generalDueDate: '2030-04-30', confirm: true, units: units(), actorId: director.id, actorName: director.name, now: t1 });
      expect(mine((await getQueue(director.id)).body)).not.toContain(id);
      expect(mine((await getQueue(director.id, 'confirmado')).body)).toContain(id);
      const first = await events(id);
      expect(first).toHaveLength(1);
      expect(first[0]).toMatchObject({ actorId: director.id, actorNameSnapshot: director.name });
      expect(first[0].occurredAt.getTime()).toBe(t1.getTime());

      await repo.saveProjectPlan({ cardId: id, generalDueDate: '2030-05-15', confirm: false, units: units(), actorId: director.id, actorName: director.name, now: at(11) });
      const row = await db.cardProjectPlan.findUniqueOrThrow({ where: { cardId: id } });
      expect(row).toMatchObject({ confirmed: false, confirmedAt: null, confirmedById: null });
      expect(await events(id)).toHaveLength(1);
      expect(mine((await getQueue(director.id)).body)).toContain(id);
      expect(mine((await getQueue(director.id, 'confirmado')).body)).not.toContain(id);

      const t2 = at(12);
      await repo.saveProjectPlan({ cardId: id, generalDueDate: '2030-05-15', confirm: true, units: units(), actorId: director2.id, actorName: director2.name, now: t2 });
      const all = await events(id);
      expect(all.map((e) => e.actorId)).toEqual([director.id, director2.id]);
      expect(all[1].actorNameSnapshot).toBe(director2.name);
      expect(all[1].occurredAt.getTime()).toBe(t2.getTime());
      const card = await repo.loadCommercialCard(db, id);
      expect(card.commercialEvents.filter((e: any) => e.type === 'PLAN_CONFIRMED')).toHaveLength(2);
    });
  });

  describe('permissões por perfil', () => {
    it('fila: Diretoria, Presidente, Vice e Presidente+Diretoria 200; demais 403; sem sessão 401', async () => {
      for (const u of [director, pres, vice, presDirector]) expect((await getQueue(u.id)).status, u.name).toBe(200);
      for (const u of [assessor, outsider, pendente, inativo]) expect((await getQueue(u.id)).status, u.name).toBe(403);
      expect((await getQueue(null)).status).toBe(401);
      expect((await getQueue(director.id, 'todos')).status).toBe(400);
    });

    it('plano e histórico do Card: leitura e escrita por perfil', async () => {
      const id = cards.perm;
      const read = async (u: UserFixture | null) => [
        (await callRoute(u?.id ?? null, plan.GET, { method: 'GET', params: { id } })).status,
        (await callRoute(u?.id ?? null, commercial.GET, { method: 'GET', params: { id } })).status,
      ];
      expect(await read(director)).toEqual([200, 200]);
      expect(await read(presDirector)).toEqual([200, 200]);
      expect(await read(pres)).toEqual([200, 200]);
      expect(await read(vice)).toEqual([200, 200]);
      expect(await read(assessor)).toEqual([200, 200]);
      expect(await read(outsider)).toEqual([403, 403]);
      expect(await read(pendente)).toEqual([403, 403]);
      expect(await read(inativo)).toEqual([403, 403]);
      expect(await read(null)).toEqual([401, 401]);

      for (const u of [pres, vice, assessor, outsider, pendente, inativo]) expect((await savePlan(u.id, id, false)).status, u.name).toBe(403);
      expect((await savePlan(null, id, false)).status).toBe(401);
      expect(await db.cardProjectPlan.count({ where: { cardId: id } })).toBe(0);
      expect((await savePlan(director.id, id, false)).status).toBe(200);
      const done = await savePlan(presDirector.id, id, true);
      expect(done.status, JSON.stringify(done.body)).toBe(200);
      expect(done.body).toEqual({ confirmed: true, units: 2 });
      expect((await events(id)).at(-1)?.actorId).toBe(presDirector.id);
    });
  });
});
