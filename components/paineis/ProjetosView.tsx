'use client';
import React from 'react';
import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import { ChartFrame, type DataTableSpec } from '@/components/charts/ChartFrame';
import { PairedBars, type PairedGroup } from '@/components/charts/PairedBars';
import { DashboardSection, SectionEmpty } from '@/components/dashboards/DashboardSection';
import { Badge, StatCard } from '@/components/ui/Display';
import { formatDayKey, formatInt } from '@/lib/dashboards/format';
import { saoPauloDayKey } from '@/lib/dashboards/period';
import { drillFilters, drillLabel, drillScope, serializeDrill, type ProjetosDrill } from '@/lib/paineis/drill';
import { filterChips } from '@/lib/paineis/filter-chips';
import { PRAZO_VALUES, SITUACAO_VALUES, serializePanelQuery, type PanelQuery } from '@/lib/paineis/params';
import { STATUS_LABEL, type ProjetoListItem } from '@/lib/paineis/projetos-aggregate';
import { clearAllFilters, withFilter, type FilterKey } from '@/lib/paineis/query-edit';
import { PRAZO_LABEL, SCOPE_LABEL, type ProjetosDTO } from '@/lib/paineis/types';
import { formatBRL, pluralize } from '@/lib/ui/format';
import { DetailColumn } from './DetailTable';
import { PeriodTable } from './PeriodTable';
import { Card } from '@/components/ui/card';
import { DrillDownPanel } from './DrillDownPanel';
import { FilterBar } from './FilterBar';
import { FilterSelect } from './FilterSelect';
import { IndicatorGrid } from './IndicatorGrid';
import { DeadlineStrip, DeliveriesChart, StatusChart } from './ProjectCharts';
import { periodText } from './shared';
import { usePanelQuery } from './usePanelQuery';
type ListItem = ProjetoListItem & { href: string };
const dayOf = (iso: string) => formatDayKey(saoPauloDayKey(new Date(iso)));
const rowKeyOf = (item: ListItem) => `${item.projectId}-${item.stageOrder ?? ''}`;
const nameCol: DetailColumn<ListItem> = {
  key: 'name',
  header: 'Projeto',
  cell: (i) => (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Link href={i.href} className="font-medium text-fg underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
        {i.name}
      </Link>
      {i.late ? <Badge tone="danger">Atrasada</Badge> : null}
    </span>
  ),
  sortValue: (i) => i.name,
};
const statusCol: DetailColumn<ListItem> = { key: 'status', header: 'Situação', cell: (i) => STATUS_LABEL[i.status], sortValue: (i) => STATUS_LABEL[i.status] };
const dueCol: DetailColumn<ListItem> = {
  key: 'due',
  header: 'Vencimento',
  cell: (i) => (i.effectiveDueDate ? formatDayKey(i.effectiveDueDate) : '-'),
  sortValue: (i) => i.effectiveDueDate ?? null,
};
const COLUMNS: Record<ProjetosDrill['alvo'], DetailColumn<ListItem>[]> = {
  entregas: [
    nameCol,
    statusCol,
    { key: 'done', header: 'Entregue em', cell: (i) => (i.completedAt ? dayOf(i.completedAt) : '-'), sortValue: (i) => i.completedAt ?? null },
  ],
  etapas: [
    nameCol,
    { key: 'setor', header: 'Etapa/Setor', cell: (i) => (i.setor ? `Etapa ${i.stageOrder} · ${i.setor.name}` : '-'), sortValue: (i) => i.setor?.name ?? null },
    dueCol,
  ],
  status: [nameCol, statusCol, { key: 'prazo', header: 'Prazo', cell: (i) => (i.prazo ? PRAZO_LABEL[i.prazo] : '-'), sortValue: (i) => (i.prazo ? PRAZO_LABEL[i.prazo] : null) }, dueCol],
  prazo: [nameCol, statusCol, { key: 'prazo', header: 'Prazo', cell: (i) => (i.prazo ? PRAZO_LABEL[i.prazo] : '-'), sortValue: (i) => (i.prazo ? PRAZO_LABEL[i.prazo] : null) }, dueCol],
};
function rowOf(item: ListItem) {
  const parts: string[] = [];
  if (item.setor) parts.push(`Etapa ${item.stageOrder} · ${item.setor.name}`);
  if (item.effectiveDueDate) parts.push(`prazo ${formatDayKey(item.effectiveDueDate)}`);
  if (item.completedAt) parts.push(`entregue em ${dayOf(item.completedAt)}`);
  if (!item.setor && !item.completedAt) parts.push(STATUS_LABEL[item.status]);
  if (!item.setor && item.prazo) parts.push(PRAZO_LABEL[item.prazo]);
  return {
    key: `${item.projectId}-${item.stageOrder ?? ''}`,
    title: item.name,
    detail: parts.join(' · '),
    badge: item.late ? 'Atrasada' : undefined,
    href: item.href,
  };
}
/**
 * Visão Projetos. Acima da dobra: indicadores e os gráficos de setor (no prazo × atrasadas) e de situação; os prazos
 * e as entregas vêm logo abaixo. A seleção de gráfico vai para a URL (`ver`) e abre a lista do recorte; projetos que a
 * pessoa não pode ver em detalhe entram só como contagem.
 */
export function ProjetosView({ data, query, period }: { data: ProjetosDTO; query: PanelQuery; period?: React.ReactNode }) {
  const nav = usePanelQuery('projetos');
  if (query.view !== 'projetos') return null;
  const ver = nav.ver;
  const filters = query.filters;
  const periodLabel = periodText(data.period);
  const setores = data.filterOptions.setores;
  const chips = filterChips(query, { setores });
  const charts = data.charts;
  const edit = (key: FilterKey, value: string | undefined) => nav.navigate(withFilter(query, key, value));
  const open = (next: ProjetosDrill) => {
    const same = ver !== null && serializeDrill(ver) === serializeDrill(next);
    nav.navigate(query, { ver: same ? null : next, mode: 'push' });
  };
  const close = () => nav.navigate(query, { ver: null, mode: 'push' });
  const setorName = (code: string) => setores.find((s) => s.code === code)?.name ?? code;
  const bucketName = (start: string) => {
    const b = charts.deliveriesSeries.buckets.find((x) => x.start === start);
    return b ? `${formatDayKey(b.start)} a ${formatDayKey(b.end)}` : formatDayKey(start);
  };
  let drillUrl = '';
  if (ver) {
    const merged = { ...query, filters: drillFilters(filters, ver) } as PanelQuery;
    const sp = serializePanelQuery(merged);
    sp.set('alvo', ver.alvo);
    if (ver.alvo === 'entregas') sp.set('bucket', ver.bucket);
    drillUrl = `/api/paineis/projetos/lista?${sp.toString()}`;
  }
  const sectors: PairedGroup[] = [...charts.stackedBySector.sectors]
    .sort((a, b) => b.atrasadas - a.atrasadas || a.name.localeCompare(b.name, 'pt-BR'))
    .map((x) => ({ key: x.code, label: x.name, onTime: x.noPrazo, late: x.atrasadas }));
  const mes = charts.deliveriesSeries.agrupar === 'mes';
  const sectorTotal = charts.stackedBySector.totals.total;
  const sectorTable: DataTableSpec = {
    headers: ['Setor', 'No prazo', 'Atrasadas'],
    rows: sectors.map((g) => ({ key: g.key, cells: [g.label, g.onTime, g.late] })),
  };
  const sectorSelected = ver?.alvo === 'etapas' ? { key: ver.setor, series: ver.etapas === 'atrasada' ? ('late' as const) : ver.etapas === 'no_prazo' ? ('onTime' as const) : undefined } : null;
  return (
    <div className="space-y-3 sm:space-y-4">
      <FilterBar period={period} summary={`Período: ${periodLabel}`} chips={chips} onRemove={(key) => edit(key, undefined)} onClear={() => nav.navigate(clearAllFilters(query))}>
          <FilterSelect label="Setor executor" value={filters.setor} options={setores.map((s) => ({ value: s.code, label: s.name }))} onChange={(v) => edit('setor', v)} />
          <FilterSelect
            label="Situação"
            value={filters.situacao}
            options={SITUACAO_VALUES.map((v) => ({ value: v, label: STATUS_LABEL[v] }))}
            onChange={(v) => edit('situacao', v)}
          />
          <FilterSelect label="Prazo" value={filters.prazo} options={PRAZO_VALUES.map((v) => ({ value: v, label: PRAZO_LABEL[v] }))} onChange={(v) => edit('prazo', v)} />
      </FilterBar>
      <IndicatorGrid indicators={data.indicators} tone={{ projetosAtrasados: 'danger' }} period={data.period} />
      <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <DeliveriesChart
            title="Quantas entregas tivemos em cada período?"
            series={charts.deliveriesSeries}
            periodLabel={periodLabel}
            selectedKey={ver?.alvo === 'entregas' ? ver.bucket : null}
            onSelect={(bucket) => open({ alvo: 'entregas', bucket })}
          />
        </div>
        <div className="min-w-0">
          <ChartFrame
            title="Onde estão os atrasos?"
            scope="ATUAL"
            total={{ value: sectorTotal, label: sectorTotal === 1 ? 'etapa ativa' : 'etapas ativas' }}
            dataTable={sectorTable}
          >
            {sectors.length === 0 ? (
              <SectionEmpty>Nenhuma etapa ativa.</SectionEmpty>
            ) : (
              <PairedBars
                ariaLabel="Etapas no prazo e atrasadas por setor"
                groups={sectors}
                selected={sectorSelected}
                onSelectGroup={(g) => open({ alvo: 'etapas', setor: g.key })}
                onSelect={(g, series) => open({ alvo: 'etapas', setor: g.key, etapas: series === 'late' ? 'atrasada' : 'no_prazo' })}
              />
            )}
          </ChartFrame>
        </div>
      </div>
      <Card className="p-3" role="region" aria-label={`Entregas por ${mes ? 'mês' : 'semana'}`}>
        <PeriodTable
          caption={`Entregas por ${mes ? 'mês' : 'semana'}, ${periodLabel}`}
          periodHeader={mes ? 'Mês' : 'Semana'}
          columns={[{ key: 'entregas', header: 'Entregas', tone: 'brand' }]}
          cumulative={{ key: 'entregas', header: 'Acumulado' }}
          rows={charts.deliveriesSeries.buckets.map((b) => ({
            key: b.start,
            label: `${mes ? 'Mês' : 'Semana'} de ${formatDayKey(b.start).slice(0, 5)} a ${formatDayKey(b.end)}`,
            values: { entregas: b.count },
          }))}
          selected={ver?.alvo === 'entregas' ? { row: ver.bucket } : null}
          onSelect={(bucket) => open({ alvo: 'entregas', bucket })}
        />
      </Card>
      {ver ? (
        <DrillDownPanel<ListItem>
          title={drillLabel(ver, { setor: setorName, bucket: bucketName })}
          scope={drillScope(ver)}
          periodLabel={drillScope(ver) === 'PERIODO' ? periodLabel : undefined}
          url={drillUrl}
          noun={ver.alvo === 'etapas' ? ['etapa', 'etapas'] : ['projeto', 'projetos']}
          onClose={close}
          toRow={rowOf}
          columns={COLUMNS[ver.alvo]}
          rowKey={rowKeyOf}
        />
      ) : null}
      <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-3">
        <div className="min-w-0">
          <StatusChart
            title="Como estão os projetos?"
            distribution={charts.statusDistribution}
            selectedKey={ver?.alvo === 'status' ? ver.situacao : null}
            onSelect={(key) => open({ alvo: 'status', situacao: key })}
            emptyMessage="Nenhum projeto."
          />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <DeadlineStrip
            title="O que vence e quando?"
            groups={charts.deadlineBuckets.groups}
            selectedKey={ver?.alvo === 'prazo' ? ver.prazo : null}
            onSelect={(key) => open({ alvo: 'prazo', prazo: key })}
            emptyMessage="Nenhum projeto ativo com prazo."
          />
        </div>
      </div>
      {data.detail ? (
        <DashboardSection title="Detalhe dos seus projetos" icon={ClipboardList} description="Só dos projetos que você pode ver em detalhe" className="min-w-0">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <li>
              <StatCard label="Etapas atrasadas" value={formatInt(data.detail.lateStages)} tone="danger" hint={SCOPE_LABEL.ATUAL} className="h-full" />
            </li>
            <li>
              <StatCard label="Pendências do cliente" value={formatInt(data.detail.openClientPendencies)} tone="warning" hint={SCOPE_LABEL.ATUAL} className="h-full" />
            </li>
            <li>
              <StatCard
                label={data.detail.completedValue.label}
                value={formatBRL(data.detail.completedValue.total)}
                hint={`${SCOPE_LABEL.PERIODO} · ${pluralize(data.detail.completedValue.projects, 'projeto', 'projetos')}${
                  data.detail.completedValue.previousTotal === undefined ? '' : ` · período anterior: ${formatBRL(data.detail.completedValue.previousTotal)}`
                }`}
                className="h-full"
              />
            </li>
          </ul>
          <p className="mt-3 text-xs text-fg-muted">{data.detail.completedValue.note}</p>
        </DashboardSection>
      ) : null}
    </div>
  );
}
