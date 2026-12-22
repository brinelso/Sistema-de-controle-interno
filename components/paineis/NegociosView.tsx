'use client';
import React from 'react';
import { Percent, Rows3 } from 'lucide-react';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { HorizontalBars } from '@/components/charts/HorizontalBars';
import { AreaTrend } from '@/components/charts/AreaTrend';
import { chartScopeText } from '@/components/charts/ChartScope';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/Input';
import type { AnalysisPeriodKey } from '@/lib/dashboards/period';
import { PeriodTable } from './PeriodTable';
import { DashboardSection } from '@/components/dashboards/DashboardSection';
import Link from 'next/link';
import { formatDayKey, formatInt } from '@/lib/dashboards/format';
import { saoPauloDayKey } from '@/lib/dashboards/period';
import { filterChips } from '@/lib/paineis/filter-chips';
import { SERIE_LABEL, SERIES, type NegociosListItem, type VolumeDTO } from '@/lib/paineis/negocios-aggregate';
import { serializePanelQuery, type PanelQuery, type Serie } from '@/lib/paineis/params';
import {
  clearAllFilters,
  hasNegociosSelection,
  withAgrupar,
  withFilter,
  withNegociosSelection,
  type FilterKey,
} from '@/lib/paineis/query-edit';
import { SCOPE_LABEL, type NegociosDTO } from '@/lib/paineis/types';
import { DrillDownPanel } from './DrillDownPanel';
import type { DetailColumn } from './DetailTable';
import { FilterBar } from './FilterBar';
import { FilterSelect } from './FilterSelect';
import { IndicatorGrid } from './IndicatorGrid';
import { GanhoNote, SegmentedToggle, periodText } from './shared';
import { usePanelQuery } from './usePanelQuery';
type CardItem = Omit<NegociosListItem, 'phaseId'> & { href: string };
const dayOf = (iso: string) => formatDayKey(saoPauloDayKey(new Date(iso)));
const NO_OWNER = 'Sem responsável';
const rowKeyOf = (i: CardItem) => `${i.id}-${i.serie ?? ''}`;
const BASE_COLUMNS: DetailColumn<CardItem>[] = [
  {
    key: 'card',
    header: 'Card',
    cell: (i) => (
      <Link href={i.href} className="font-medium text-fg underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
        {i.title}
      </Link>
    ),
    sortValue: (i) => i.title,
  },
  { key: 'etapa', header: 'Etapa', cell: (i) => i.phaseName || 'Sem etapa', sortValue: (i) => i.phaseName || null },
  { key: 'resp', header: 'Responsável', cell: (i) => i.assigneeName ?? NO_OWNER, sortValue: (i) => i.assigneeName ?? null },
];
/** Série e Data só existem nos recortes do gráfico de período; no recorte por etapa (situação atual) saem da tabela. */
const PERIOD_COLUMNS: DetailColumn<CardItem>[] = [
  { key: 'serie', header: 'Série', cell: (i) => (i.serie ? SERIE_LABEL[i.serie] : '-'), sortValue: (i) => (i.serie ? SERIE_LABEL[i.serie] : null) },
  { key: 'data', header: 'Data', cell: (i) => (i.at ? dayOf(i.at) : '-'), sortValue: (i) => i.at ?? null },
];
const PERIODO_OPTIONS = [
  { value: '90d', label: '90 dias' },
  { value: '30d', label: '30 dias' },
  { value: '7d', label: '7 dias' },
] as const;
const AGRUPAR_OPTIONS = [
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mês' },
] as const;
function bucketText(data: NegociosDTO, start: string): string {
  const b = data.groupedSeries.buckets.find((x) => x.start === start);
  return b ? `${formatDayKey(b.start)} a ${formatDayKey(b.end)}` : formatDayKey(start);
}
/**
 * Visão Negócios. Acima da dobra: indicadores comerciais e os dois gráficos principais (colunas agrupadas "No período" e
 * pipeline atual "Situação atual"); a lista do recorte clicado abre logo abaixo. Seleção, filtros, agrupamento e período
 * ficam na URL (`serie`, `bucket`, `fase`, `resp`, `etapa`, `origem`, `agrupar`, `periodo`...).
 */
export function NegociosView({ data, query, period }: { data: NegociosDTO; query: PanelQuery; period?: React.ReactNode }) {
  const nav = usePanelQuery('negocios');
  const uid = React.useId().replace(/:/g, '');
  if (query.view !== 'negocios') return null;
  const filters = query.filters;
  const periodLabel = periodText(data.period);
  const options = data.filterOptions;
  const chips = filterChips(query, { negocios: options });
  const edit = (key: FilterKey, value: string | undefined) => nav.navigate(withFilter(query, key, value));
  const sameSelection = (sel: { serie?: Serie; bucket?: string; fase?: string }) =>
    filters.serie === sel.serie && filters.bucket === sel.bucket && filters.fase === sel.fase;
  const select = (sel: { serie?: Serie; bucket?: string; fase?: string }) =>
    nav.navigate(withNegociosSelection(query, sameSelection(sel) ? null : sel), { mode: 'push' });
  const closeDrill = () => nav.navigate(withNegociosSelection(query, null), { mode: 'push' });
  const drillOpen = hasNegociosSelection(filters);
  let drillTitle = '';
  let drillScope: 'ATUAL' | 'PERIODO' = 'PERIODO';
  let noun: [string, string] = ['card', 'cards'];
  if (filters.fase !== undefined) {
    drillTitle = `Etapa: ${data.pipelineByPhase.phases.find((p) => p.id === filters.fase)?.name ?? filters.fase}`;
    drillScope = 'ATUAL';
  } else if (drillOpen) {
    const when = filters.bucket ? bucketText(data, filters.bucket) : periodLabel;
    drillTitle = `${filters.serie ? SERIE_LABEL[filters.serie] : 'Propostas, ganhos e perdas'}, ${when}`;
    if (!filters.serie) noun = ['registro', 'registros'];
  }
  const drillUrl = `/api/paineis/negocios/cards?${serializePanelQuery(query).toString()}`;
  const group = data.groupedSeries;
  const pipeline = data.pipelineByPhase;
  const isOutcome = (stageType: string) => stageType === 'GANHO' || stageType === 'PERDIDO';
  const openPhases = pipeline.phases.filter((p) => !isOutcome(p.stageType));
  const outcomePhases = pipeline.phases.filter((p) => isOutcome(p.stageType));
  /** "Cards em andamento": só etapas abertas; Ganho e Perdido ficam de fora. */
  const openTotal = openPhases.reduce((a, p) => a + p.count, 0);
  const barMax = Math.max(1, ...pipeline.phases.map((p) => p.count));
  const previous = data.period.previous;
  const agruparLabel = filters.agrupar === 'mes' ? 'Mês' : 'Semana';
  const noEvents = SERIES.every((s) => group.totals[s] === 0);
  const rangeOf = (b: { start: string; end: string }) => `${formatDayKey(b.start).slice(0, 5)} a ${formatDayKey(b.end)}`;
  const n = group.buckets.length;
  const granularity = filters.agrupar === 'mes' ? `Por mês · ${n} ${n === 1 ? 'mês' : 'meses'}` : `Por semana · ${n} ${n === 1 ? 'semana' : 'semanas'}`;
  const periodoValue: string = query.range.periodo;
  const periodoKnown = PERIODO_OPTIONS.some((o) => o.value === periodoValue);
  const setPeriodo = (v: string) => nav.setRange({ periodo: v as AnalysisPeriodKey, comparar: query.range.comparar });
  return (
    <div className="space-y-3 sm:space-y-4">
      <FilterBar period={period} summary={`Período: ${periodLabel}`} chips={chips} onRemove={(key) => edit(key, undefined)} onClear={() => nav.navigate(clearAllFilters(query))}>
        <FilterSelect
          label="Responsável"
          value={filters.resp}
          options={options.responsaveis.map((r) => ({ value: r.id, label: r.name }))}
          onChange={(v) => edit('resp', v)}
        />
        <FilterSelect
          label="Etapa"
          value={filters.etapa}
          options={options.etapas.map((e) => ({ value: e.id, label: e.name }))}
          onChange={(v) => edit('etapa', v)}
        />
        {options.origens.length > 0 || filters.origem !== undefined ? (
          <FilterSelect
            label="Origem do lead"
            value={filters.origem}
            options={options.origens.map((o) => ({ value: o.key, label: o.label }))}
            onChange={(v) => edit('origem', v)}
          />
        ) : null}
      </FilterBar>
      <div className="space-y-1.5 sm:space-y-2">
        <IndicatorGrid indicators={data.indicators.map(({ note: _note, ...i }) => i)} />
        {data.appliedFilters.length > 0 ? (
          <p className="text-xs text-fg-muted" data-testid="open-proposals-filtered">
            Propostas em aberto: <span>Com filtros aplicados</span>
          </p>
        ) : null}
        {previous ? (
          <p className="text-xs text-fg-muted" data-testid="compare-ranges">
            Comparando {periodLabel} com o período anterior, {formatDayKey(previous.de)} a {formatDayKey(previous.ate)}.
          </p>
        ) : null}
        <GanhoNote note={data.note} className="p-2 max-sm:[&_p]:leading-snug max-sm:[&_p:last-child]:mt-0 max-sm:[&_p:last-child]:text-[11px]" />
      </div>
      <Card role="region" aria-labelledby={`${uid}-evolucao`}>
        <CardHeader className="gap-2 p-3 pb-2 sm:gap-3 sm:p-4 sm:pb-2 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-1">
            <CardTitle as="h2" id={`${uid}-evolucao`} className="text-sm sm:text-base">
              Como ganhos e perdas evoluem?
            </CardTitle>
            <CardDescription>
              <span className="max-sm:hidden">{chartScopeText('PERIODO', periodLabel)} · </span>
              {granularity}
            </CardDescription>
            <p className="flex flex-wrap gap-x-2 text-xs tabular-nums text-fg sm:text-sm">
              <span><strong>{formatInt(group.totals.propostas)}</strong> propostas concluídas</span>
              <span className="text-success-soft"><strong>{formatInt(group.totals.ganhos)}</strong> ganhos</span>
              <span className="text-danger-soft"><strong>{formatInt(group.totals.perdas)}</strong> perdas</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:block">
              <SegmentedToggle label="Período" value={periodoValue} options={PERIODO_OPTIONS} onChange={setPeriodo} />
            </div>
            <div className="sm:hidden">
              <label htmlFor={`${uid}-per`} className="sr-only">Período do gráfico</label>
              <Select id={`${uid}-per`} value={periodoKnown ? periodoValue : ''} onChange={(e) => e.target.value && setPeriodo(e.target.value)}>
                {periodoKnown ? null : <option value="">Personalizado</option>}
                {PERIODO_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </div>
            <SegmentedToggle label="Agrupar por" value={filters.agrupar} options={AGRUPAR_OPTIONS} onChange={(v) => nav.navigate(withAgrupar(query, v))} />
          </div>
        </CardHeader>
        <CardContent className="p-3 pt-0 sm:p-4 sm:pt-0">
          {noEvents ? (
            <p className="text-sm text-fg-muted">Nenhum evento no período.</p>
          ) : (
            <AreaTrend
              className="h-[200px] sm:h-[210px]"
              ariaLabel="Ganhos e perdas ao longo do período"
              summary={`Ganhos e perdas por ${filters.agrupar === 'mes' ? 'mês' : 'semana'}, ${periodLabel}: ${group.totals.ganhos} ganhos, ${group.totals.perdas} perdas.`}
              points={group.buckets.map((b) => ({
                key: b.start,
                label: b.label,
                range: `${agruparLabel} de ${rangeOf(b)}`,
                values: { ganhos: b.ganhos, perdas: b.perdas },
              }))}
              series={[
                { key: 'ganhos', label: SERIE_LABEL.ganhos, tone: 'success' },
                { key: 'perdas', label: SERIE_LABEL.perdas, tone: 'danger' },
              ]}
            />
          )}
        </CardContent>
      </Card>
      <Card className="p-3">
        <PeriodTable
          caption={`Ganhos e perdas por ${filters.agrupar === 'mes' ? 'mês' : 'semana'}, ${periodLabel}`}
          periodHeader={agruparLabel}
          columns={[
            { key: 'propostas', header: SERIE_LABEL.propostas, tone: 'brand' },
            { key: 'ganhos', header: SERIE_LABEL.ganhos, tone: 'success' },
            { key: 'perdas', header: SERIE_LABEL.perdas, tone: 'danger' },
          ]}
          rows={group.buckets.map((b) => ({
            key: b.start,
            label: `${agruparLabel} de ${rangeOf(b)}`,
            values: { propostas: b.propostas, ganhos: b.ganhos, perdas: b.perdas },
          }))}
          selected={filters.bucket !== undefined ? { row: filters.bucket, column: filters.serie } : null}
          onSelect={(bucket, serie) => select({ serie: serie as Serie, bucket })}
        />
      </Card>
      {drillOpen ? (
        <DrillDownPanel<CardItem>
          title={drillTitle}
          scope={drillScope}
          periodLabel={drillScope === 'PERIODO' ? periodLabel : undefined}
          url={drillUrl}
          noun={noun}
          onClose={closeDrill}
          columns={filters.fase !== undefined ? BASE_COLUMNS : [...BASE_COLUMNS, ...PERIOD_COLUMNS]}
          rowKey={rowKeyOf}
          caption="Cards do recorte"
          toRow={(item) => ({
            key: `${item.id}-${item.serie ?? ''}`,
            title: item.title,
            detail: `${item.phaseName || 'Sem etapa'} · ${item.assigneeName ?? 'Sem responsável'}`,
            badge: item.serie && !filters.serie ? SERIE_LABEL[item.serie] : undefined,
            href: item.href,
          })}
        />
      ) : null}
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="min-w-0">
          <ChartFrame
            title="Onde estão os cards agora?"
            scope="ATUAL"
            total={{ value: openTotal, label: 'Cards em andamento' }}
            dataTable={{
              headers: ['Etapa', 'Cards'],
              rows: pipeline.phases.map((p) => ({ key: p.id, cells: [p.name, p.count] })),
            }}
          >
            {pipeline.phases.length === 0 ? (
              <p className="text-sm text-fg-muted">Nenhuma etapa no funil.</p>
            ) : (
              <div className="space-y-5">
                <HorizontalBars
                  ariaLabel="Cards em andamento por etapa, na ordem do funil"
                  items={openPhases.map((p) => ({ key: p.id, label: p.name, value: p.count, onSelect: () => select({ fase: p.id }), selected: filters.fase === p.id }))}
                  max={barMax}
                />
                <div>
                  <h4 className="mb-1.5 border-t border-border pt-3 text-sm font-semibold text-fg">Desfechos</h4>
                  {outcomePhases.length === 0 ? (
                    <p className="text-sm text-fg-muted">Nenhuma etapa de desfecho no funil.</p>
                  ) : (
                    <>
                      <HorizontalBars
                        ariaLabel="Desfechos: ganho"
                        tone="success"
                        items={outcomePhases.filter((p) => p.stageType === 'GANHO').map((p) => ({ key: p.id, label: p.name, value: p.count, onSelect: () => select({ fase: p.id }), selected: filters.fase === p.id }))}
                        max={barMax}
                      />
                      <HorizontalBars
                        ariaLabel="Desfechos: perdido"
                        tone="danger"
                        items={outcomePhases.filter((p) => p.stageType !== 'GANHO').map((p) => ({ key: p.id, label: p.name, value: p.count, onSelect: () => select({ fase: p.id }), selected: filters.fase === p.id }))}
                        max={barMax}
                      />
                    </>
                  )}
                </div>
              </div>
            )}
          </ChartFrame>
        </div>
        <div className="min-w-0">
          {data.leadsByOrigin ? (
            <VolumeBars title="De onde vêm os leads?" noun="Origem" volume={data.leadsByOrigin} periodLabel={periodLabel} empty="Nenhum lead no período." />
          ) : (
            <DashboardSection title="De onde vêm os leads?" icon={Rows3} description={`${SCOPE_LABEL.PERIODO}: leads criados em ${periodLabel}`}>
              <p className="text-sm text-fg-muted">{data.unavailable.leadsByOrigin ?? 'Indisponível.'}</p>
            </DashboardSection>
          )}
        </div>
        <div className="min-w-0">
          <VolumeBars title="Quem trabalha mais leads?" noun="Responsável" volume={data.leadsByAssignee} periodLabel={periodLabel} empty="Nenhum lead no período." />
        </div>
        <DashboardSection
          title={<span className="text-sm">Qual é a taxa de conversão dos Cards?</span>}
          icon={Percent}
          description={`${SCOPE_LABEL.PERIODO}: coorte de cards criados em ${periodLabel}`}
          className="min-w-0"
        >
          {data.conversion ? (
            <div>
              <p className="text-3xl font-semibold tabular-nums text-fg" data-testid="conversion-value">
                {Math.round(data.conversion.rate * 100)}% · {data.conversion.numerator} de {data.conversion.denominator} cards
              </p>
              <p className="mt-1 text-sm text-fg-muted">
                Cards criados de {formatDayKey(data.conversion.de)} a {formatDayKey(data.conversion.ate)} que hoje são ganho comercial.
              </p>
            </div>
          ) : (
            <p className="text-sm text-fg-muted">{data.unavailable.conversion ?? 'Indisponível.'}</p>
          )}
        </DashboardSection>
      </div>
    </div>
  );
}

/** Leads por origem ou por responsável: barras horizontais em ordem decrescente, números à direita, zero é dado observado. */
function VolumeBars({
  title,
  noun,
  volume,
  periodLabel,
  empty,
}: {
  title: string;
  noun: string;
  volume: VolumeDTO;
  periodLabel: string;
  empty: string;
}) {
  const items = [...volume.items].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'pt-BR'));
  return (
    <ChartFrame
      title={title}
      scope="PERIODO"
      periodLabel={periodLabel}
      total={{ value: volume.total, label: 'leads criados no período' }}
      dataTable={{ headers: [noun, 'Leads'], rows: items.map((i) => ({ key: i.key || 'sem', cells: [i.label, i.count] })) }}
    >
      {items.length === 0 ? (
        <p className="text-sm text-fg-muted">{empty}</p>
      ) : (
        <HorizontalBars ariaLabel={title} items={items.map((i) => ({ key: i.key || 'sem', label: i.label, value: i.count }))} />
      )}
    </ChartFrame>
  );
}
