// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

afterEach(cleanup);

describe('Card', () => {
  it('usa tokens, soma className e repassa ref', () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <Card ref={ref} className="extra" data-testid="card">
        <CardHeader>
          <CardTitle>Título</CardTitle>
        </CardHeader>
        <CardContent>Conteúdo</CardContent>
      </Card>,
    );
    const card = screen.getByTestId('card');
    expect(card.className).toContain('rounded-card border border-border bg-surface-raised text-fg shadow-card');
    expect(card.className).toContain('extra');
    expect(ref.current).toBe(card);
    expect(screen.getByText('Título').tagName).toBe('H3');
    expect(screen.getByText('Conteúdo').className).toContain('p-4 pt-0');
  });
  it('CardTitle as="h2" gera h2', () => {
    render(<CardTitle as="h2">Dois</CardTitle>);
    expect(screen.getByRole('heading', { level: 2, name: 'Dois' })).toBeTruthy();
  });
});
