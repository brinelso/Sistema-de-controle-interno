/**
 * Regra P (D4): "Propostas em aberto" = Cards da unidade de vendas em etapa RP não final e não cancelados.
 * Situação atual: nenhum período entra no `where`. A mesma regra existe em SQL (`openProposalsWhere`) e em
 * memória (`isOpenProposal`, usada pelo agregador do painel Negócios); um teste de propriedade as liga.
 */
import type { Prisma } from '@prisma/client';
import { COMMERCIAL_CONFIG } from './config';

export function openProposalsWhere(unitCode: string = COMMERCIAL_CONFIG.salesUnitCode): Prisma.CardWhereInput {
  return {
    cancelledAt: null,
    phase: { stageType: 'RP', isFinal: false, pipe: { unit: { code: unitCode } } },
  };
}

/** A unidade já vem filtrada pela carga das linhas. */
export function isOpenProposal(
  card: { cancelledAt: Date | null },
  phase: { stageType: string; isFinal: boolean },
): boolean {
  return card.cancelledAt === null && phase.stageType === 'RP' && !phase.isFinal;
}
