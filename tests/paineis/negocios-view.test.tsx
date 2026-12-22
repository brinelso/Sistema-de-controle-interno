// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NEGOCIOS } from './fixtures';
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/paineis/negocios',
}));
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
});
