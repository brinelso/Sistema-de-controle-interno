// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DrillDownPanel } from '@/components/paineis/DrillDownPanel';
import { NEGOCIOS } from './fixtures';
import { parsePanelQuery } from '@/lib/paineis/params';
import { NegociosView } from '@/components/paineis/NegociosView';

const state: { value: any } = { value: null };
vi.mock('@/components/dashboards/useDashboard', () => ({ useDashboard: () => ({ state: state.value, reload: vi.fn() }) }));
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
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams(''), usePathname: () => '/paineis/negocios' }));

const card = (n: number, o: any = {}) => ({
  id: `c${n}`, title: `Card ${n}`, phaseName: 'Proposta', assigneeName: `Pessoa ${n}`, serie: 'ganhos', at: `2026-05-${String((n % 28) + 1).padStart(2, '0')}T15:00:00.000Z`, href: `/cards/c${n}`, ...o,
});
const set = (items: any[], total = items.length) => (state.value = { status: 'ok', data: { total, items } });
const query = (() => {
  const r = parsePanelQuery('negocios', new URLSearchParams('serie=ganhos&bucket=2026-05-01'));
  if (!r.ok) throw new Error(r.message);
  return r.query;
})();
const data: any = NEGOCIOS;
afterEach(cleanup);

describe('Negócios: recorte em tabela', () => {
  it('mesmo card em duas séries gera 2 linhas e drill-count = total da API', () => {
    set([card(1, { serie: 'ganhos' }), card(1, { serie: 'propostas' })]);
    render(<NegociosView data={data} query={query} />);
    expect(screen.getByTestId('drill-count').textContent).toBe('2 cards');
    expect(within(screen.getByRole('table', { name: /Cards do recorte/ })).getAllByRole('row').length).toBe(3);
  });

  it('ordena por Responsável com "Sem responsável" por último e por Data', () => {
    set([card(1, { assigneeName: null }), card(2, { assigneeName: 'Ana' }), card(3, { assigneeName: 'Bia' })]);
    render(<NegociosView data={data} query={query} />);
    const names = () => within(screen.getByRole('table', { name: /Cards do recorte/ })).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[2].textContent);
    fireEvent.click(screen.getByRole('button', { name: /Responsável/ }));
    expect(names()).toEqual(['Ana', 'Bia', 'Sem responsável']);
    fireEvent.click(screen.getByRole('button', { name: /Data/ }));
    const dates = within(screen.getByRole('table', { name: /Cards do recorte/ })).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[4].textContent);
    expect(dates).toEqual(['02/05/2026', '03/05/2026', '04/05/2026']);
  });

  it('mais de 25 itens pagina', () => {
    set(Array.from({ length: 30 }, (_, i) => card(i + 1)));
    render(<NegociosView data={data} query={query} />);
    expect(within(screen.getByRole('table', { name: /Cards do recorte/ })).getAllByRole('row').length).toBe(26);
    expect(screen.getByText('Próxima')).toBeTruthy();
  });

  it('DrillDownPanel mantém a legenda padrão sem caption', () => {
    set([card(1)]);
    render(<DrillDownPanel<any> title="x" scope="PERIODO" url="/x" noun={['a', 'b']} onClose={() => {}} toRow={(i) => ({ key: i.id, title: i.title })} columns={[{ key: 't', header: 'T', cell: (i) => i.title }]} />);
    expect(screen.getByRole('table', { name: 'Projetos do recorte' })).toBeTruthy();
  });
});
