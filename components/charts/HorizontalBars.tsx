'use client';
import React from 'react';
import Link from 'next/link';
import { FOCUS, SOLID_BG, fmtInt, type SolidTone } from './chart-kit';

export interface HBarItem {
  key: string;
  label: string;
  value: number;
  /** Destaque opcional (ex.: atrasados); muda a cor e o texto continua igual. */
  highlight?: boolean;
  href?: string;
  onSelect?: () => void;
  /** Item aberto no detalhe (`aria-pressed`, só em botão). */
  selected?: boolean;
}

/** Barra simples por item, na ordem dada, com escala comum (ou `max` fixo), nome completo à esquerda e valor à direita. */
export function HorizontalBars({
  items,
  tone = 'primary',
  highlightTone = 'danger',
  max,
  ariaLabel,
}: {
  items: readonly HBarItem[];
  tone?: SolidTone;
  highlightTone?: SolidTone;
  max?: number;
  ariaLabel: string;
}) {
  const scale = Math.max(1, max ?? 0, ...items.map((i) => i.value));
  return (
    <ul aria-label={ariaLabel} className="space-y-1.5">
      {items.map((it) => {
        const row = (
          <span className="block w-full text-left">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-sm text-fg break-normal [hyphens:manual]">{it.label}</span>
              <span className="shrink-0 text-sm font-medium tabular-nums text-fg">{fmtInt(it.value)}</span>
            </span>
            <span className="mt-1 block h-3" aria-hidden="true">
              {it.value > 0 && (
                <span className={`block h-full rounded-r-sm ${SOLID_BG[it.highlight ? highlightTone : tone]}`} style={{ width: `${(it.value / scale) * 100}%` }} />
              )}
            </span>
          </span>
        );
        const cls = `block w-full rounded-control px-1 py-1 hover:bg-surface-hover aria-pressed:bg-primary-subtle ${FOCUS}`;
        return (
          <li key={it.key}>
            {it.href ? (
              <Link href={it.href} className={cls}>
                {row}
              </Link>
            ) : it.onSelect ? (
              <button type="button" aria-pressed={it.selected ?? false} onClick={it.onSelect} className={cls}>
                {row}
              </button>
            ) : (
              <div className="px-1 py-1">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
