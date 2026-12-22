'use client';

import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { cn } from '@/components/ui/cn';
import { formatInt } from '@/lib/dashboards/format';

export type AreaTone = 'success' | 'danger' | 'brand';
export interface AreaTrendSeries {
  key: string;
  label: string;
  tone: AreaTone;
}
export interface AreaTrendPoint {
  key: string;
  label: string;
  /** "24/09 a 30/09/2026" */
  range: string;
  values: Record<string, number>;
}

const TONES: Record<AreaTone, { light: string; dark: string }> = {
  success: { light: 'rgb(var(--success))', dark: 'rgb(var(--success-soft))' },
  danger: { light: 'rgb(var(--danger))', dark: 'rgb(var(--danger-soft))' },
  brand: { light: 'rgb(var(--chart-1))', dark: 'rgb(var(--chart-1))' },
};

/** ChartAreaInteractive do dashboard-01 (shadcn) adaptado: séries por props, cores só por tokens. */
export function AreaTrend({
  ariaLabel,
  summary,
  points,
  series,
  className,
}: {
  ariaLabel: string;
  summary: string;
  points: AreaTrendPoint[];
  series: AreaTrendSeries[];
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const summaryId = `${uid}-resumo`;
  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [s.key, { label: s.label, theme: TONES[s.tone] }]),
  );
  const data = points.map((p) => ({ label: p.label, range: p.range, ...p.values }));

  return (
    <>
      <ChartContainer
        config={config}
        role="group"
        aria-label={ariaLabel}
        aria-describedby={summaryId}
        className={cn('aspect-auto h-[240px] w-full sm:h-[260px]', className)}
      >
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`${uid}-fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={`var(--color-${s.key})`} stopOpacity={0.35} />
                <stop offset="95%" stopColor={`var(--color-${s.key})`} stopOpacity={0.05} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                indicator="dot"
                labelFormatter={(_, p) => p?.[0]?.payload?.range}
                formatter={(value, name, item) => (
                  <>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="flex flex-1 items-center justify-between gap-4 leading-none">
                      <span className="text-fg-muted">{config[String(name)]?.label ?? name}</span>
                      <span className="font-mono font-medium tabular-nums text-fg">{formatInt(Number(value))}</span>
                    </span>
                  </>
                )}
              />
            }
          />
          {series.map((s) => (
            <Area
              key={s.key}
              dataKey={s.key}
              type="linear"
              strokeWidth={2}
              fill={`url(#${uid}-fill-${s.key})`}
              stroke={`var(--color-${s.key})`}
              dot={{ r: 3, strokeWidth: 2, fill: `var(--color-${s.key})`, stroke: 'rgb(var(--surface-raised))' }}
              activeDot={{ r: 5 }}
            />
          ))}
          <ChartLegend content={<ChartLegendContent />} />
        </AreaChart>
      </ChartContainer>
      <p id={summaryId} className="sr-only">
        {summary}
      </p>
    </>
  );
}
