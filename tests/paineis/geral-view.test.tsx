// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { COMMERCIAL, GERAL } from './fixtures';
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/paineis',
}));
vi.mock('next/link', () => ({ default: ({ children, ...p }: any) => <a {...p}>{children}</a> }));
import { GeralView } from '@/components/paineis/GeralView';
import { parsePanelQuery } from '@/lib/paineis/params';

const query = (() => {
  const r = parsePanelQuery('geral', new URLSearchParams(''));
  if (!r.ok) throw new Error(r.message);
  return r.query;
})();
const many = Array.from({ length: 9 }, (_, i) => ({ kind: 'ETAPA_ATRASADA', title: `Projeto ${i}`, detail: 'x', href: `/projetos/p${i}` }));
const base: any = GERAL;
afterEach(() => {
  cleanup();
  nav.push.mockClear();
});

describe('GeralView (tarefa 13)', () => {
  it('mostra o resumo do período e os gráficos com título em forma de pergunta', () => {
    render(<GeralView data={base} query={query} />);
    expect(screen.getByText(/^Período:/)).toBeTruthy();
    for (const h of ['Quantas entregas tivemos em cada período?', 'Como estão distribuídos os projetos hoje?', 'O que vence e quando?', 'O que precisa de ação hoje?'])
      expect(screen.getByRole('heading', { name: h })).toBeTruthy();
  });

  it('Atenção agora mostra 6 itens e "Ver todos" expande', () => {
    render(<GeralView data={{ ...base, attention: { items: many } }} query={query} />);
    const list = () => screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/projetos/'));
    expect(list()).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos (9)' }));
    expect(list()).toHaveLength(9);
  });

  it('sem commercial o resumo comercial não aparece; com commercial aparece', () => {
    const { rerender } = render(<GeralView data={base} query={query} />);
    expect(screen.queryByText('Resumo comercial')).toBeNull();
    rerender(<GeralView data={{ ...base, commercial: COMMERCIAL }} query={query} />);
    expect(screen.getByText('Resumo comercial')).toBeTruthy();
  });

  it('total de entregas = soma da tabela sr-only', () => {
    render(<GeralView data={base} query={query} />);
    const sum = base.charts.deliveriesSeries.buckets.reduce((s: number, b: any) => s + b.count, 0);
    expect(sum).toBe(base.charts.deliveriesSeries.total);
    const frame = screen.getByRole('region', { name: 'Quantas entregas tivemos em cada período?' });
    fireEvent.click(within(frame).getByRole('button', { name: /Ver dados/ }));
    const rows = within(frame).getAllByRole('row').slice(1);
    expect(rows.reduce((s, r) => s + Number(within(r).getAllByRole('cell').at(-1)!.textContent), 0)).toBe(sum);
    expect(within(frame).getAllByText(String(sum)).length).toBeGreaterThan(0);
  });

  it('clicar numa coluna abre a lista na Visão Projetos', () => {
    render(<GeralView data={base} query={query} />);
    const frame = screen.getByRole('region', { name: 'Quantas entregas tivemos em cada período?' });
    fireEvent.click(within(frame).getByRole('button', { name: '19/05 (19/05/2026 a 25/05/2026): 2' }));
    const u = new URL(nav.push.mock.calls[0][0], 'http://x');
    expect(u.pathname).toBe('/paineis/projetos');
    expect(u.searchParams.get('ver')).toBe('entregas:2026-05-19');
  });
});
