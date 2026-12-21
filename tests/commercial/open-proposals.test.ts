/** Regra P (D4): `openProposalsWhere` e `isOpenProposal`. */
import { describe, expect, it } from 'vitest';
import { isOpenProposal, openProposalsWhere } from '@/lib/commercial/open-proposals';
import { COMMERCIAL_CONFIG } from '@/lib/commercial/config';

describe('regra P: Propostas em aberto', () => {
  it('openProposalsWhere devolve o where do contrato, com e sem unidade', () => {
    expect(openProposalsWhere()).toEqual({
      cancelledAt: null,
      phase: { stageType: 'RP', isFinal: false, pipe: { unit: { code: COMMERCIAL_CONFIG.salesUnitCode } } },
    });
    expect(openProposalsWhere('GENTE').phase).toEqual({ stageType: 'RP', isFinal: false, pipe: { unit: { code: 'GENTE' } } });
  });

  it('isOpenProposal é verdadeiro só para RP + não final + não cancelado (8 combinações)', () => {
    for (const rp of [true, false])
      for (const final of [true, false])
        for (const cancelled of [true, false]) {
          const got = isOpenProposal(
            { cancelledAt: cancelled ? new Date('2026-01-01') : null },
            { stageType: rp ? 'RP' : 'RD', isFinal: final },
          );
          expect(got).toBe(rp && !final && !cancelled);
        }
  });
});
