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
import { PeriodControls } from '@/components/paineis/PeriodControls';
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
    for (const h of ['Quantas entregas tivemos em cada período?', 'Como estão os projetos?', 'O que vence e quando?', 'O que precisa de ação hoje?'])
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

  it('as pendências ficam na mesma linha do gráfico de entregas, antes de "Como estão os projetos?"', () => {
    render(<GeralView data={base} query={query} period={<PeriodControls compact range={query.range} onChange={() => {}} />} />);
    const h = (n: string) => screen.getByRole('heading', { name: n });
    const entregas = h('Quantas entregas tivemos em cada período?');
    const atencao = h('O que precisa de ação hoje?');
    const estado = h('Como estão os projetos?');
    const row = entregas.closest('.lg\\:grid-cols-3');
    expect(row).toBeTruthy();
    expect(row!.contains(atencao)).toBe(true);
    expect(row!.contains(estado)).toBe(false);
    expect(entregas.compareDocumentPosition(atencao) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(atencao.compareDocumentPosition(estado) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('o período fica numa barra compacta "Filtros" e não há botão "Filtros"', () => {
    render(<GeralView data={base} query={query} period={<PeriodControls compact range={query.range} onChange={() => {}} />} />);
    const bar = document.querySelector('section[aria-label="Filtros"]') as HTMLElement;
    expect(bar).toBeTruthy();
    expect(within(bar).getAllByRole('combobox').length + within(bar).queryAllByRole('button').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^Filtros/ })).toBeNull();
  });

  it('atalho só no celular logo depois dos indicadores, com a contagem real, aponta para a lista e leva o foco', () => {
    render(<GeralView data={{ ...base, attention: { items: many } }} query={query} />);
    const a = screen.getByRole('link', { name: /O que precisa de ação hoje\? · 9 itens/ });
    expect(a.getAttribute('href')).toBe('#atencao');
    expect(a.className).toContain('lg:hidden');
    const grafico = screen.getByRole('heading', { name: 'Quantas entregas tivemos em cada período?' });
    expect(a.compareDocumentPosition(grafico) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(a);
    expect(document.activeElement?.id).toBe('atencao');
    const alvo = document.getElementById('atencao')!;
    expect(alvo.className).toContain('focus:ring-2');
    expect(alvo.className).toContain('focus:ring-focus');
    expect(alvo.className).not.toContain('focus-visible:outline-none');
  });
});
