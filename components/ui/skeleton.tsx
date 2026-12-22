/**
 * Skeleton (shadcn/ui). Origem: https://v3.shadcn.com/docs/components/skeleton, copiado em 2026-12-21;
 * classes trocadas pelos tokens de docs/DESIGN.md.
 */
import React from 'react';
import { cn } from '@/lib/ui/format';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse motion-reduce:animate-none rounded-control bg-surface-hover', className)} />;
}
