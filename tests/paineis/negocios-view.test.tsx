// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NEGOCIOS } from './fixtures';
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/paineis/negocios',
}));
vi.mock('recharts', async (orig) => {
  const actual = await orig<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) => (
      <div style={{ width: 800, height: 260 }}>{React.cloneElement(children, { width: 800, height: 260 })}</div>
    ),
  };
});
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock('next/link', () => ({ default: ({ children, ...p }: any) => <a {...p}>{children}</a> }));
import { NegociosView } from '@/components/paineis/NegociosView';
import { parsePanelQuery } from '@/lib/paineis/params';

const query = (() => {
  const r = parsePanelQuery('negocios', new URLSearchParams(''));
  if (!r.ok) throw new Error(r.message);
  return r.query;
})();
const base: any = NEGOCIOS;
afterEach(() => {
  cleanup();
  nav.push.mockClear();
  nav.replace.mockClear();
});

describe('NegociosView (tarefa 14)', () => {
  it('mostra a barra de filtros com o resumo do período', () => {
    render(<NegociosView data={base} query={query} />);
    expect(screen.getByRole('region', { name: 'Filtros' })).toBeTruthy();
    expect(screen.getByText(/^Período:/)).toBeTruthy();
  });

  it('mudar o responsável navega com resp na query', () => {
    render(<NegociosView data={base} query={query} />);
    fireEvent.change(screen.getByLabelText('Responsável'), { target: { value: 'u1' } });
    const calls = [...nav.push.mock.calls, ...nav.replace.mock.calls];
    expect(calls.length).toBe(1);
    expect(new URL(calls[0][0], 'http://x').searchParams.get('resp')).toBe('u1');
  });

  it('com appliedFilters o aviso aparece; sem, não', () => {
    const { rerender } = render(<NegociosView data={base} query={query} />);
    expect(screen.queryByTestId('open-proposals-filtered')).toBeNull();
    rerender(<NegociosView data={{ ...base, appliedFilters: ['resp'] }} query={query} />);
    expect(screen.getByTestId('open-proposals-filtered').textContent).toContain('Com filtros aplicados');
  });

  it('indicador "Cards em etapa de proposta" mostra o valor do DTO', () => {
    const indicators = [{ key: 'propostasAbertas', label: 'Cards em etapa de proposta', value: 17, scope: 'ATUAL' }];
    render(<NegociosView data={{ ...base, indicators }} query={query} />);
    expect(screen.getByText('Cards em etapa de proposta')).toBeTruthy();
    expect(screen.getByText('17')).toBeTruthy();
  });

  it('sem eventos no período mostra o vazio no lugar do gráfico', () => {
    const empty = { ...base, groupedSeries: { ...base.groupedSeries, totals: { propostas: 0, ganhos: 0, perdas: 0 } } };
    render(<NegociosView data={empty} query={query} />);
    expect(screen.getByText('Nenhum evento no período.')).toBeTruthy();
  });

  it('área de ganhos e perdas logo abaixo dos indicadores, com granularidade e tabela do recorte em seguida', () => {
    render(<NegociosView data={base} query={query} />);
    const card = screen.getByRole('region', { name: 'Como ganhos e perdas evoluem?' });
    expect(card.querySelector('.recharts-surface')).toBeTruthy();
    expect(card.querySelectorAll('.recharts-area').length).toBe(2);
    expect(within(card).getByText(/Por semana · 3 semanas/)).toBeTruthy();
    expect(within(card).getByText(/No período:/)).toBeTruthy();
    const table = screen.getByRole('table', { name: /Ganhos e perdas por semana/ });
    expect(card.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const rows = within(table).getAllByRole('row').slice(1).map((r) => Array.from(r.querySelectorAll('th,td')).map((c) => c.textContent));
    expect(rows[0]).toEqual(['Semana de 19/05 a 25/05/2026', '3', '2', '0']);
    expect(rows[3]).toEqual(['Total', '5', '2', '1']);
  });
  it('célula da tabela abre o recorte com serie e bucket', () => {
    render(<NegociosView data={base} query={query} />);
    fireEvent.click(screen.getByRole('button', { name: /2 ganhos comerciais em Semana de 19\/05/ }));
    const url = new URL(nav.push.mock.calls[0][0], 'http://x').searchParams;
    expect(url.get('serie')).toBe('ganhos');
    expect(url.get('bucket')).toBe('2026-05-19');
  });
  it('toggle de período dentro do card escreve periodo na URL e reflete a URL', () => {
    const q90 = parsePanelQuery('negocios', new URLSearchParams('periodo=90d'));
    if (!q90.ok) throw new Error('q');
    render(<NegociosView data={base} query={q90.query} period={<div>barra</div>} />);
    const card = screen.getByRole('region', { name: 'Como ganhos e perdas evoluem?' });
    const toggle = within(card).getByRole('group', { name: 'Período' });
    expect(within(toggle).getByRole('button', { name: '90 dias' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(toggle).getByRole('button', { name: '30 dias' }).getAttribute('aria-pressed')).toBe('false');
    expect(within(card).getAllByRole('group', { name: 'Período' })).toHaveLength(1);
    expect(screen.getByText('barra')).toBeTruthy();
    fireEvent.click(within(toggle).getByRole('button', { name: '7 dias' }));
    const calls = [...nav.push.mock.calls, ...nav.replace.mock.calls];
    expect(new URL(calls[0][0], 'http://x').searchParams.get('periodo')).toBe('7d');
  });
});
