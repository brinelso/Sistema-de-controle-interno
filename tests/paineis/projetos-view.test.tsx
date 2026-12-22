// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { PROJETOS } from './fixtures';
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/paineis/projetos',
}));
vi.mock('next/link', () => ({ default: ({ children, ...p }: any) => <a {...p}>{children}</a> }));
import { ProjetosView } from '@/components/paineis/ProjetosView';
import { parsePanelQuery } from '@/lib/paineis/params';

const query = (() => {
  const r = parsePanelQuery('projetos', new URLSearchParams(''));
  if (!r.ok) throw new Error(r.message);
  return r.query;
})();
const data: any = PROJETOS;
afterEach(() => {
  cleanup();
  nav.push.mockClear();
});

describe('ProjetosView (tarefa 11)', () => {
  it('Entregas por período vem antes de Etapas por setor', () => {
    render(<ProjetosView data={data} query={query} />);
    const a = screen.getByRole('heading', { name: 'Quantas entregas tivemos em cada período?' });
    const b = screen.getByRole('heading', { name: 'Quais setores têm etapas atrasadas?' });
    expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('total mostrado = soma das colunas da tabela sr-only', () => {
    render(<ProjetosView data={data} query={query} />);
    const sum = data.charts.deliveriesSeries.buckets.reduce((s: number, b: any) => s + b.count, 0);
    expect(sum).toBe(data.charts.deliveriesSeries.total);
    const frame = screen.getByRole('region', { name: 'Quantas entregas tivemos em cada período?' });
    fireEvent.click(within(frame).getByRole('button', { name: /Ver dados/ }));
    const table = within(frame).getByRole('table');
    const cells = within(table).getAllByRole('row').slice(1).map((r) => Number((r.lastElementChild as HTMLElement).textContent));
    expect(cells.reduce((a, b) => a + b, 0)).toBe(sum);
    expect(within(frame).getAllByText(String(sum)).length).toBeGreaterThan(0);
    expect(screen.getByText(/Clique numa coluna para ver os projetos dela/)).toBeTruthy();
  });

  it('coluna positiva navega com ver=entregas', () => {
    render(<ProjetosView data={data} query={query} />);
    const btn = screen.getAllByRole('button').find((b) => b.hasAttribute('aria-pressed') && /^19\/05/.test(b.getAttribute('aria-label') ?? ''))!;
    fireEvent.click(btn);
    expect(nav.push).toHaveBeenCalled();
    expect(String(nav.push.mock.calls[0][0])).toContain('ver=entregas');
  });

  it('FilterBar mostra o resumo do período e o detalhe só aparece com data.detail', () => {
    render(<ProjetosView data={data} query={query} />);
    expect(screen.getByRole('region', { name: 'Filtros' })).toBeTruthy();
    expect(screen.getByText(/^Período: /)).toBeTruthy();
    expect(screen.queryByText('Detalhe dos seus projetos')).toBeNull();
  });
});
