// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DetailTable, type DetailColumn } from '@/components/paineis/DetailTable';

type Row = { id: string; nome: string; n: number };
const columns: DetailColumn<Row>[] = [
  { key: 'nome', header: 'Nome', cell: (r) => r.nome, sortValue: (r) => r.nome },
  { key: 'n', header: 'Valor', cell: (r) => String(r.n), sortValue: (r) => r.n, align: 'right' },
  { key: 'x', header: 'Sem ordem', cell: () => '-' },
];
const mk = (count: number): Row[] => Array.from({ length: count }, (_, i) => ({ id: `r${i}`, nome: `Item ${String(i + 1).padStart(2, '0')}`, n: (i * 7) % count }));
const names = () => screen.getAllByRole('row').slice(1).map((r) => r.querySelector('td')?.textContent);
const th = (name: string) => screen.getByRole('columnheader', { name: new RegExp(name) });

afterEach(cleanup);

describe('DetailTable', () => {
  it('aria-sort muda ao clicar e reordena', () => {
    render(<DetailTable rows={mk(3)} columns={columns} rowKey={(r) => r.id} caption="Detalhes" />);
    expect(th('Nome').getAttribute('aria-sort')).toBe('none');
    expect(screen.getByRole('columnheader', { name: 'Sem ordem' }).hasAttribute('aria-sort')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Nome/ }));
    expect(th('Nome').getAttribute('aria-sort')).toBe('ascending');
    fireEvent.click(screen.getByRole('button', { name: /Nome/ }));
    expect(th('Nome').getAttribute('aria-sort')).toBe('descending');
    expect(names()).toEqual(['Item 03', 'Item 02', 'Item 01']);
    fireEvent.click(screen.getByRole('button', { name: /Nome/ }));
    expect(th('Nome').getAttribute('aria-sort')).toBe('ascending');
  });

  it('cabeçalho é botão nativo focável (Enter/Espaço disparam o clique do navegador)', () => {
    render(<DetailTable rows={mk(3)} columns={columns} rowKey={(r) => r.id} caption="Detalhes" />);
    const btn = screen.getByRole('button', { name: /Valor/ });
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('type')).toBe('button');
    btn.focus();
    expect(document.activeElement).toBe(btn);
    // jsdom não converte Enter/Espaço em click; o navegador faz isso em <button>.
    fireEvent.click(btn);
    expect(th('Valor').getAttribute('aria-sort')).toBe('ascending');
    fireEvent.click(btn);
    expect(th('Valor').getAttribute('aria-sort')).toBe('descending');
  });

  it('25 linhas sem paginação; 26 com', () => {
    const { rerender } = render(<DetailTable rows={mk(25)} columns={columns} rowKey={(r) => r.id} caption="Detalhes" />);
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull();
    rerender(<DetailTable rows={mk(26)} columns={columns} rowKey={(r) => r.id} caption="Detalhes" />);
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeTruthy();
    expect(screen.getByText('1 a 25 de 26')).toBeTruthy();
  });

  it('Próxima avança e ordenar volta à página 1', () => {
    render(<DetailTable rows={mk(30)} columns={columns} rowKey={(r) => r.id} caption="Detalhes" />);
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByText('26 a 30 de 30')).toBeTruthy();
    expect(names()).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: /Nome/ }));
    expect(screen.getByText('1 a 25 de 30')).toBeTruthy();
  });

  it('sem linhas não renderiza a tabela', () => {
    render(<DetailTable rows={[]} columns={columns} rowKey={(r) => r.id} caption="Detalhes" />);
    expect(screen.queryByRole('table')).toBeNull();
  });
});
