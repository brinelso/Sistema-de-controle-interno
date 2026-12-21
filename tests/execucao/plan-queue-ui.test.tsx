// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

let profile: any = null;
vi.mock('@/contexts/ProfileContext', () => ({ useProfile: () => ({ currentProfile: profile }) }));

import { PlanQueueSection } from '@/components/execucao/PlanQueueSection';

const base = { status: 'ATIVO', globalRole: null, departmentCode: null, departmentRole: null, sectors: [], org: null as any };
const PROFILES = {
  diretoria: { ...base, id: 'd', org: { projectAuthority: true, appointableUnits: [] } },
  presidencia: { ...base, id: 'p', globalRole: 'PRESIDENTE', org: { projectAuthority: false, appointableUnits: [] } },
  acumulador: { ...base, id: 'a', globalRole: 'PRESIDENTE', org: { projectAuthority: true, appointableUnits: [] } },
  gerente: { ...base, id: 'g', departmentCode: 'NEGOCIOS', departmentRole: 'GERENTE', org: { projectAuthority: false, appointableUnits: ['NEGOCIOS'] } },
  assessor: { ...base, id: 's', departmentCode: 'NEGOCIOS', departmentRole: 'ASSESSOR', org: { projectAuthority: false, appointableUnits: [] } },
  outra: { ...base, id: 'o', departmentCode: 'MIDIAS', departmentRole: 'ASSESSOR', org: { projectAuthority: false, appointableUnits: [] } },
  pendente: { ...base, id: 'x', status: 'PENDENTE', org: { projectAuthority: true, appointableUnits: [] } },
  inativo: { ...base, id: 'i', status: 'INATIVO', org: { projectAuthority: true, appointableUnits: [] } },
};

const item = (n: number, state = 'AUSENTE') => ({
  cardId: `c${n}`, title: `Proposta ${n}`, client: `Cliente ${n}`, assigneeName: `Resp ${n}`, phaseName: 'Proposta', enteredStageAt: '2026-12-01T10:00:00.000Z', daysInStage: n + 2,
  plan: { state, units: 0, generalDueDate: null },
});
const queue = (items: any[], over: Record<string, unknown> = {}) => ({ situacao: 'pendente', total: items.length, hasMore: false, items, ...over });

type Handler = (url: string, init?: RequestInit) => { status: number; body: unknown } | undefined;
function mockFetch(handler: Handler) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const r = handler(String(url), init) ?? { status: 404, body: {} };
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body };
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); profile = null; });

describe('fila Cards aguardando plano', () => {
  it('mostra carregando e depois a lista com os campos do contrato e o estado em texto', async () => {
    profile = PROFILES.diretoria;
    mockFetch((url) => (url.startsWith('/api/cards/awaiting-plan') ? { status: 200, body: queue([item(1), item(2, 'RASCUNHO')]) } : undefined));
    render(<PlanQueueSection />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(await screen.findByText('Proposta 1')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Cards aguardando plano/ }).textContent).toContain('(2)');
    const row = screen.getByText('Proposta 2').closest('li')!;
    expect(row.textContent).toContain('Cliente 2');
    expect(row.textContent).toContain('Resp 2');
    expect(row.textContent).toContain('Proposta');
    expect(row.textContent).toContain('4 dias na etapa');
    expect(row.textContent).toContain('Rascunho');
    expect(screen.getByText('Sem plano')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir plano de Proposta 1' })).toBeTruthy();
  });

  it('vazio, erro com tentar de novo e 403', async () => {
    profile = PROFILES.diretoria;
    let n = 0;
    const fn = mockFetch(() => (n++ === 0 ? { status: 500, body: {} } : { status: 200, body: queue([]) }));
    render(<PlanQueueSection />);
    fireEvent.click(await screen.findByRole('button', { name: /Tentar de novo/ }));
    expect(await screen.findByText('Nenhum Card aguardando plano')).toBeTruthy();
    expect(fn).toHaveBeenCalledTimes(2);
    cleanup();
    mockFetch(() => ({ status: 403, body: {} }));
    render(<PlanQueueSection />);
    expect(await screen.findByText('Sem acesso à lista de planos')).toBeTruthy();
  });

  it('hasMore mostra "Mostrando 100 de N" e o filtro Confirmados chama situacao=confirmado', async () => {
    profile = PROFILES.presidencia;
    const items = Array.from({ length: 100 }, (_, i) => item(i));
    const fn = mockFetch(() => ({ status: 200, body: queue(items, { total: 130, hasMore: true }) }));
    render(<PlanQueueSection />);
    expect(await screen.findByText('Mostrando 100 de 130')).toBeTruthy();
    expect(fn.mock.calls[0][0]).toBe('/api/cards/awaiting-plan?situacao=pendente');
    fireEvent.change(screen.getByLabelText('Mostrar'), { target: { value: 'confirmado' } });
    await waitFor(() => expect(fn.mock.calls.some((c) => c[0] === '/api/cards/awaiting-plan?situacao=confirmado')).toBe(true));
  });

  it.each(['gerente', 'assessor', 'outra', 'pendente', 'inativo'] as const)('perfil %s não renderiza a seção nem chama a API', (name) => {
    profile = PROFILES[name];
    const fn = mockFetch(() => ({ status: 200, body: queue([]) }));
    const { container } = render(<PlanQueueSection />);
    expect(container.innerHTML).toBe('');
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('gaveta com o editor do plano', () => {
  const PLAN = (confirmed: boolean) => ({ plan: { confirmed, generalDueDate: '2026-12-30', units: [{ unitCode: 'MIDIAS', order: 1, plannedSize: 2, dueDate: '2026-12-20', source: 'MANUAL' }] } });
  const COMMERCIAL = { events: [{ id: 'e1', type: 'PLAN_CONFIRMED', occurredAt: '2026-12-10T15:30:00.000Z', actorName: 'Diana Diretora', fromPhase: null, toPhase: null, valueBefore: null, valueAfter: null, justification: null }], valueHistory: { original: null, current: null, entries: [] }, cancelled: false, legacyWon: false };
  function setup(confirmed: boolean) {
    return mockFetch((url, init) => {
      if (url.startsWith('/api/cards/awaiting-plan')) return { status: 200, body: queue([item(1, confirmed ? 'CONFIRMADO' : 'RASCUNHO')]) };
      if (url === '/api/units') return { status: 200, body: [{ code: 'MIDIAS', name: 'Mídias', type: 'DEPARTMENT' }] };
      if (url === '/api/cards/c1/commercial') return { status: 200, body: COMMERCIAL };
      if (url === '/api/cards/c1/project-plan') return init?.method === 'PATCH' ? { status: 200, body: { confirmed: JSON.parse(String(init.body)).confirm } } : { status: 200, body: PLAN(confirmed) };
      return undefined;
    });
  }
  const open = async () => { fireEvent.click(await screen.findByRole('button', { name: 'Abrir plano de Proposta 1' })); return screen.findByRole('dialog'); };
  const patches = (fn: ReturnType<typeof mockFetch>) => fn.mock.calls.filter((c) => (c[1] as any)?.method === 'PATCH');

  it('Diretoria edita plano confirmado: mostra quem e quando, "Editar plano", aviso e salva rascunho com confirm:false', async () => {
    profile = PROFILES.diretoria;
    const fn = setup(true);
    render(<PlanQueueSection />);
    const dialog = await open();
    expect(await within(dialog).findByText('Diana Diretora')).toBeTruthy();
    expect(dialog.textContent).toContain('10/12/2026 12:30');
    expect(within(dialog).queryByRole('button', { name: /Salvar rascunho/ })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: /Editar plano/ }));
    expect(within(dialog).getByText('Salvar volta o plano a Rascunho e exige nova confirmação.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: /Salvar rascunho/ }));
    await waitFor(() => expect(patches(fn).length).toBe(1));
    expect(JSON.parse(String((patches(fn)[0][1] as any).body)).confirm).toBe(false);
    await waitFor(() => expect(fn.mock.calls.filter((c) => String(c[0]).startsWith('/api/cards/awaiting-plan')).length).toBe(2));
  });

  it('confirmar envia confirm:true e o editor só chama /commercial, /project-plan e /api/units', async () => {
    profile = PROFILES.diretoria;
    const fn = setup(false);
    render(<PlanQueueSection />);
    const dialog = await open();
    fireEvent.click(await within(dialog).findByRole('button', { name: /Confirmar plano/ }));
    await waitFor(() => expect(patches(fn).length).toBe(1));
    expect(JSON.parse(String((patches(fn)[0][1] as any).body)).confirm).toBe(true);
    const urls = fn.mock.calls.map((c) => String(c[0]));
    expect(urls.filter((u) => u.startsWith('/api/cards/c1')).every((u) => u === '/api/cards/c1/commercial' || u === '/api/cards/c1/project-plan')).toBe(true);
    expect(urls.some((u) => /^\/api\/cards\/c1\/?$/.test(u))).toBe(false);
  });

  it('Presidência sem Diretoria vê o plano só em leitura', async () => {
    profile = PROFILES.presidencia;
    setup(true);
    render(<PlanQueueSection />);
    const dialog = await open();
    expect(await within(dialog).findByText('Diana Diretora')).toBeTruthy();
    for (const name of [/Editar plano/, /Salvar rascunho/, /Confirmar plano/]) expect(within(dialog).queryByRole('button', { name })).toBeNull();
  });

  it('quem acumula Presidência e Diretoria edita e confirma', async () => {
    profile = PROFILES.acumulador;
    setup(false);
    render(<PlanQueueSection />);
    const dialog = await open();
    expect(await within(dialog).findByRole('button', { name: /Salvar rascunho/ })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: /Confirmar plano/ })).toBeTruthy();
  });
});
