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
  it('Skeleton é aria-hidden', () => {
    const { container } = render(<Skeleton className="h-4" />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
