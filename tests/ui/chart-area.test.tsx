// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';

vi.mock('recharts', async (orig) => {
  const actual = await orig<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) => (
      <div style={{ width: 800, height: 260 }}>{React.cloneElement(children, { width: 800, height: 260 })}</div>
    ),
  };
});

import { AreaTrend } from '@/components/charts/AreaTrend';

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

const points = [
  { key: 'a', label: '24/09', range: '24/09 a 30/09/2026', values: { ganhos: 1, perdas: 2 } },
  { key: 'b', label: '01/10', range: '01/10 a 07/10/2026', values: { ganhos: 3, perdas: 0 } },
  { key: 'c', label: '08/10', range: '08/10 a 14/10/2026', values: { ganhos: 2, perdas: 1 } },
];
const series = [
  { key: 'ganhos', label: 'Ganhos comerciais', tone: 'success' as const },
  { key: 'perdas', label: 'Perdas', tone: 'danger' as const },
];

describe('AreaTrend', () => {
  it('renderiza SVG, 2 áreas, legenda, resumo acessível e tema por token', () => {
    const { container, getByText } = render(
      <AreaTrend ariaLabel="Ganhos e perdas" summary="6 ganhos, 3 perdas" points={points} series={series} />,
    );
    expect(container.querySelector('.recharts-surface')).not.toBeNull();
    expect(container.querySelectorAll('.recharts-area').length).toBe(2);
    expect(getByText('Ganhos comerciais')).toBeTruthy();
    expect(getByText('Perdas')).toBeTruthy();
    const group = container.querySelector('[role="group"]')!;
    expect(group.getAttribute('aria-label')).toBe('Ganhos e perdas');
    const desc = container.querySelector(`#${group.getAttribute('aria-describedby')}`);
    expect(desc?.textContent).toBe('6 ganhos, 3 perdas');
    const css = container.querySelector('style')?.innerHTML ?? '';
    expect(css).toContain('.dark [data-chart=');
    expect(css).toContain('--color-ganhos');
    const curves = Array.from(container.querySelectorAll('path.recharts-area-curve'));
    expect(curves.length).toBe(2);
    curves.forEach((c) => expect(c.getAttribute('d')).not.toMatch(/C/));
  });

  it('cada série tem um ponto visível por bucket (os valores são agregados)', async () => {
    const { container } = render(<AreaTrend ariaLabel="Ganhos e perdas" summary="x" points={points} series={series} />);
    await waitFor(() => {
      const areas = Array.from(container.querySelectorAll('.recharts-area'));
      expect(areas.length).toBe(2);
      areas.forEach((a) => expect(a.querySelectorAll('.recharts-area-dot').length).toBe(points.length));
    }, { timeout: 5000 });
  });
});
