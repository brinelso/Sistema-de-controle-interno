import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { withAuth, withUnitOrg, assert } from '@/lib/api';
import { canViewPlanQueue } from '@/lib/permissions';
import { COMMERCIAL_CONFIG } from '@/lib/commercial/config';
import { loadPlanQueue } from '@/lib/commercial/plan-queue';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const querySchema = z.object({ situacao: z.enum(['pendente', 'confirmado']).default('pendente') });

// D1 (decisão 03): Diretoria de Projetos e Presidência leem a fila; a permissão é decidida antes de ler Cards.
export const GET = withAuth(async (request, { actor }) => {
  const actorOrg = await withUnitOrg(actor, [COMMERCIAL_CONFIG.salesUnitCode], { projectAuthority: true });
  assert(canViewPlanQueue(actorOrg), 'Sem acesso à lista de planos.');
  const raw = new URL(request.url).searchParams.get('situacao');
  const { situacao } = querySchema.parse({ situacao: raw ?? undefined });
  const result = await loadPlanQueue(prisma, { situacao });
  return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
});
