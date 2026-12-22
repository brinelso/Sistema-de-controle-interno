// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach } from 'vitest';
import { FilterBar } from '@/components/paineis/FilterBar';
import { Skeleton } from '@/components/ui/skeleton';
import type { FilterChip } from '@/lib/paineis/filter-chips';

afterEach(cleanup);
const chips = [
  { key: 'resp', name: 'Responsável', value: 'Ana' },
  { key: 'etapa', name: 'Etapa', value: 'Proposta' },
] as unknown as FilterChip[];

describe('FilterBar', () => {
  it('mostra resumo, filhos e chama onRemove e onClear', () => {
    const onRemove = vi.fn();
    const onClear = vi.fn();
    render(
      <FilterBar summary="Período: 01/01 a 02/01" chips={chips} onRemove={onRemove} onClear={onClear}>
        <span>seletores</span>
      </FilterBar>,
    );
    expect(screen.getByRole('region', { name: 'Filtros' })).toBeTruthy();
    expect(screen.getByText('Período: 01/01 a 02/01')).toBeTruthy();
    expect(screen.getByText('seletores')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Remover filtro Etapa/ }));
    expect(onRemove).toHaveBeenCalledWith('etapa');
    fireEvent.click(screen.getByRole('button', { name: /Limpar/ }));
    expect(onClear).toHaveBeenCalled();
  });
  it('sem chips não mostra Limpar', () => {
    render(
      <FilterBar chips={[]} onRemove={() => {}} onClear={() => {}}>
        <span />
      </FilterBar>,
    );
    expect(screen.queryByRole('button', { name: /Limpar/ })).toBeNull();
  });
  it('com period e 3 filtros, tudo fica numa única seção "Filtros"', () => {
    render(
      <FilterBar
        period={<div data-testid="periodo">período</div>}
        summary="24/09/2026 a 22/12/2026"
        chips={[]}
        onRemove={() => {}}
        onClear={() => {}}
      >
        <select aria-label="A" />
        <select aria-label="B" />
        <select aria-label="C" />
      </FilterBar>,
    );
    const regions = screen.getAllByRole('region', { name: 'Filtros' });
    expect(regions).toHaveLength(1);
    expect(regions[0].contains(screen.getByTestId('periodo'))).toBe(true);
    expect(regions[0].querySelectorAll('select')).toHaveLength(3);
    expect(regions[0].textContent).toContain('24/09/2026 a 22/12/2026');
  });
  it('botão "Filtros (1)" abre diálogo com os selects; Esc fecha e devolve o foco', () => {
    render(
      <FilterBar period={<span>p</span>} chips={[chips[0]]} onRemove={() => {}} onClear={() => {}}>
        <select aria-label="Resp" />
      </FilterBar>,
    );
    const btn = screen.getByRole('button', { name: /^Filtros \(1\)/ });
    expect(btn.getAttribute('aria-haspopup')).toBe('dialog');
    btn.focus();
    fireEvent.click(btn);
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('select')).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(btn);
  });
  it('sem filhos não há botão "Filtros"', () => {
    render(<FilterBar period={<span>p</span>} chips={[]} onRemove={() => {}} onClear={() => {}} />);
    expect(screen.queryByRole('button', { name: /^Filtros/ })).toBeNull();
  });
  it('"Nenhum filtro ativo." não é visível sem chips', () => {
    render(
      <FilterBar chips={[]} onRemove={() => {}} onClear={() => {}}>
        <span />
      </FilterBar>,
    );
    expect(screen.getByText('Nenhum filtro ativo.').className).toContain('sr-only');
  });
  it('Skeleton é aria-hidden', () => {
    const { container } = render(<Skeleton className="h-4" />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
