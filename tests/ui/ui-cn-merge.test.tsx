// @vitest-environment jsdom
import React from 'react';
import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';

describe('primitivas shadcn resolvem conflito de classes', () => {
  it('CardContent pt-4 vence pt-0', () => {
    const { container } = render(<CardContent className="pt-4" data-x />);
    const c = (container.firstChild as HTMLElement).className;
    expect(c).toContain('pt-4');
    expect(c).not.toContain('pt-0');
  });
  it('CardTitle text-base vence text-sm', () => {
    const { container } = render(<CardTitle className="text-base">x</CardTitle>);
    const c = (container.firstChild as HTMLElement).className;
    expect(c).toContain('text-base');
    expect(c).not.toContain('text-sm');
  });
  it('tokens próprios sobrevivem', () => {
    const { container } = render(<Card className="p-2" />);
    const c = (container.firstChild as HTMLElement).className;
    expect(c).toContain('rounded-card');
    expect(c).toContain('shadow-card');
    expect(cn('text-fg', 'text-fg-muted')).toContain('text-fg-muted');
  });
});
