// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DrillDownPanel } from '@/components/paineis/DrillDownPanel';
import type { DetailColumn } from '@/components/paineis/DetailTable';

const state: { value: any } = { value: null };
vi.mock('@/components/dashboards/useDashboard', () => ({ useDashboard: () => ({ state: state.value, reload: vi.fn() }) }));
vi.mock('next/link', () => ({ default: ({ children, ...p }: any) => <a {...p}>{children}</a> }));

type Item = { id: string; name: string };
const items = (n: number): Item[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Projeto ${i + 1}` }));
const columns: DetailColumn<Item>[] = [{ key: 'name', header: 'Projeto', cell: (r) => r.name, sortValue: (r) => r.name }];
const props = {
  title: 'Entregas',
  scope: 'PERIODO' as const,
  url: '/x',
  noun: ['projeto', 'projetos'] as [string, string],
  onClose: () => {},
  toRow: (i: Item) => ({ key: i.id, title: i.name }),
};
const ok = (n: number, hiddenCount = 0) => (state.value = { status: 'ok', data: { total: n + hiddenCount, items: items(n), hiddenCount } });

describe('DrillDownPanel com tabela', () => {
  beforeEach(() => ok(3));
  afterEach(cleanup);

  it('com columns: contador = total e 3 linhas de dados', () => {
    render(<DrillDownPanel<Item> {...props} columns={columns} rowKey={(i) => i.id} />);
    expect(screen.getByTestId('drill-count').textContent).toBe('3 projetos');
    expect(screen.getByRole('table', { name: 'Projetos do recorte' })).toBeTruthy();
    expect(screen.getAllByRole('row').length).toBe(4);
    expect(screen.queryByText('Próxima')).toBeNull();
  });

  it('com 30 itens: 25 linhas e paginação', () => {
    ok(30);
    render(<DrillDownPanel<Item> {...props} columns={columns} rowKey={(i) => i.id} />);
    expect(screen.getAllByRole('row').length).toBe(26);
    expect(screen.getByText('Próxima')).toBeTruthy();
  });

  it('sem columns: segue em lista', () => {
    render(<DrillDownPanel<Item> {...props} />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getAllByRole('listitem').length).toBe(3);
  });

  it('hiddenCount explicado em texto, também só com ocultos', () => {
    state.value = { status: 'ok', data: { total: 2, items: [], hiddenCount: 2 } };
    render(<DrillDownPanel<Item> {...props} columns={columns} rowKey={(i) => i.id} />);
    expect(screen.getByText(/2 itens que você não tem permissão de detalhar/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
