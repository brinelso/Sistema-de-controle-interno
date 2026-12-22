// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DeliveriesChart } from '@/components/paineis/ProjectCharts';

describe('DeliveriesChart sem entregas', () => {
  it('mostra vazio e não convida a clicar', () => {
    const series = { agrupar: 'mes', total: 0, buckets: [{ start: '2020-01-01', end: '2020-01-31', label: 'jan/20', count: 0 }] } as never;
    render(<DeliveriesChart series={series} periodLabel="01/01/2020 a 31/01/2020" onSelect={() => {}} />);
    expect(screen.getByText('Nenhuma entrega no período.')).toBeTruthy();
    expect(screen.queryByText(/Clique numa coluna/)).toBeNull();
  });
});
