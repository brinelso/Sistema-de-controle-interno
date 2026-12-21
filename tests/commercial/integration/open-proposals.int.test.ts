/**
 * D4 / tarefa 07: regra P ("Propostas em aberto") nas quatro telas, com Postgres real.
 * Pulado sem `RUN_DB_TESTS=1` + `TEST_DATABASE_URL` (banco `*_test`); rode só com `npm run test:int`.
 * Semeia, na unidade de vendas, 6 Cards em RP aberta, um em RP final, um RP cancelado, e um RP em OUTRA unidade.
 * Os números absolutos são comparados com `count(openProposalsWhere())` (o banco pode ter outros Cards, como a demo).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { isOpenProposal, openProposalsWhere } from '@/lib/commercial/open-proposals';
import {
  RUN_INTEGRATION,
  assertTestDatabase,
  callRoute,
  cleanupCommercial,
  createFixtures,
  openCommercialDb,
  uniquePrefix,
  type Fixtures,
  type FunnelFixture,
  type UserFixture,
} from './support';

vi.mock('server-only', () => ({}));
vi.mock('@/auth', async () => (await import('./support')).authModuleMock());

describe.skipIf(!RUN_INTEGRATION)('D4: regra P nas quatro telas (Postgres)', () => {
  const prefix = uniquePrefix('rp');
  let db: PrismaClient;
  let fx: Fixtures;
  let funnel: FunnelFixture;
  let other: FunnelFixture;
  let pres: UserFixture;
  let homeRoute: typeof import('@/app/api/home/route');
  let geralRoute: typeof import('@/app/api/paineis/geral/route');
  let negociosRoute: typeof import('@/app/api/paineis/negocios/route');
  let unitRoute: typeof import('@/app/api/dashboards/units/[code]/route');
  let ownIds: string[] = [];

  const home = async (periodo: string) => (await callRoute(pres.id, homeRoute.GET, { path: `/api/home?periodo=${periodo}` })).body;
  const geral = async (periodo: string) => (await callRoute(pres.id, geralRoute.GET, { path: `/api/paineis/geral?periodo=${periodo}` })).body;
  const negocios = async (periodo: string, extra = '') =>
    (await callRoute(pres.id, negociosRoute.GET, { path: `/api/paineis/negocios?periodo=${periodo}${extra}` })).body;
  const antigo = async (periodo: string) =>
    (await callRoute(pres.id, unitRoute.GET, { path: `/api/dashboards/units/NEGOCIOS?periodo=${periodo}`, params: { code: 'NEGOCIOS' } })).body;
  const aberto = (body: any) => body.indicators.find((i: any) => i.key === 'propostasAbertas').value as number;
  const todas = async (periodo: string) => ({
    home: (await home(periodo)).commercial.proposalsOpen as number,
    geral: aberto((await geral(periodo)).commercial),
    negocios: aberto(await negocios(periodo)),
    antigo: (await antigo(periodo)).commercial.proposalsOpenNow as number,
  });

  beforeAll(async () => {
    assertTestDatabase(process.env.TEST_DATABASE_URL, 'regra P');
    ({ db } = await openCommercialDb());
    fx = createFixtures(db, prefix);
    await cleanupCommercial(db, prefix);
    homeRoute = await import('@/app/api/home/route');
    geralRoute = await import('@/app/api/paineis/geral/route');
    negociosRoute = await import('@/app/api/paineis/negocios/route');
    unitRoute = await import('@/app/api/dashboards/units/[code]/route');
    pres = await fx.user('PRESIDENTE', { name: 'Presidente RP' });
    funnel = await fx.funnel();
    other = await fx.funnel({ unitCode: 'GENTE' });

    const ids: string[] = [];
    for (let i = 1; i <= 6; i++) ids.push((await fx.card(funnel, 'RP', { title: `RP aberto ${i}` })).id); // 6º Card fora da lista de 5
    await db.card.update({ where: { id: ids[0] }, data: { assigneeId: pres.id } });
    ids.push((await fx.card(funnel, 'RD', { title: 'RD' })).id);
    // Etapa RP final: segundo funil da unidade de vendas (há uma etapa por tipo e funil).
    const finalFunnel = await fx.funnel();
    await db.phase.update({ where: { id: finalFunnel.phases.RP.id }, data: { isFinal: true } });
    const finalCard = (await fx.card(finalFunnel, 'RP', { title: 'RP em etapa final' })).id;
    // RP cancelado.
    const cancelled = await fx.card(funnel, 'RP', { title: 'RP cancelado' });
    await db.card.update({ where: { id: cancelled.id }, data: { cancelledAt: new Date() } });
    // RP em outra unidade.
    const outra = await fx.card(other, 'RP', { title: 'RP outra unidade' });
    ownIds = [...ids, finalCard, cancelled.id, outra.id];
  }, 300_000);

  afterAll(async () => {
    if (!db) return;
    await cleanupCommercial(db, prefix);
    await db.$disconnect();
  }, 60_000);

  it('(a) as quatro telas dão o mesmo número, igual ao count de openProposalsWhere', async () => {
    const expected = await db.card.count({ where: openProposalsWhere() });
    const r = await todas('30d');
    expect(r).toEqual({ home: expected, geral: expected, negocios: expected, antigo: expected });
  });

  it('(b) conta o 6º Card e ignora etapa final, cancelado e outra unidade', async () => {
    const mine = await db.card.count({ where: { AND: [openProposalsWhere(), { id: { startsWith: prefix } }] } });
    expect(mine).toBe(6);
    const all = await db.card.findMany({ where: { id: { startsWith: prefix } }, select: { id: true, title: true } });
    expect(all).toHaveLength(ownIds.length);
    const counted = await db.card.findMany({ where: { AND: [openProposalsWhere(), { id: { startsWith: prefix } }] }, select: { title: true } });
    expect(counted.map((c) => c.title).every((t) => t.startsWith('RP aberto'))).toBe(true);
  });

  it('(c) a lista da Home mostra 5 enquanto o total é maior', async () => {
    const h = await home('30d');
    expect(h.pendingProposals).toHaveLength(5);
    expect(h.commercial.proposalsOpen).toBeGreaterThan(5);
  });

  it('(d) consulta ao banco e contagem em memória dão o mesmo resultado', async () => {
    const cards = await db.card.findMany({
      where: { phase: { pipe: { unit: { code: 'NEGOCIOS' } } } },
      select: { id: true, cancelledAt: true, phase: { select: { stageType: true, isFinal: true } } },
    });
    const memory = cards.filter((c) => isOpenProposal(c, c.phase)).length;
    expect(memory).toBe(await db.card.count({ where: openProposalsWhere('NEGOCIOS') }));
  });

  it('(e) períodos 7d e 90d dão o mesmo número nas quatro telas', async () => {
    expect(await todas('7d')).toEqual(await todas('90d'));
  });

  it('(f) resp em Negócios reduz o número e appliedFilters lista o filtro', async () => {
    const semFiltro = await negocios('30d');
    const comResp = await negocios('30d', `&resp=${pres.id}`);
    expect(aberto(comResp)).toBe(1);
    expect(aberto(comResp)).toBeLessThan(aberto(semFiltro));
    expect(semFiltro.appliedFilters).toEqual([]);
    expect(comResp.appliedFilters.length).toBeGreaterThan(0);
  });
});
