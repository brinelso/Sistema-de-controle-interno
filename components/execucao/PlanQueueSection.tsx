'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardList, RefreshCw } from 'lucide-react';
import { useProfile } from '@/contexts/ProfileContext';
import { canConfirmProjectPlan, canViewPlanQueue } from '@/lib/permissions';
import { Badge, EmptyState, ErrorState, LoadingState } from '@/components/ui/Display';
import type { BadgeTone } from '@/components/ui/Display';
import { Select } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { ProjectPlanEditor } from '@/components/commercial/ProjectPlanEditor';

import type { PlanQueueItem, PlanQueueResponse } from '@/lib/commercial/plan-queue';
type PlanState = PlanQueueItem['plan']['state'];

type Situacao = 'pendente' | 'confirmado';
type Failure = { forbidden: boolean; message: string };

const STATE_LABEL: Record<PlanState, { label: string; tone: BadgeTone }> = {
  AUSENTE: { label: 'Sem plano', tone: 'warning' },
  RASCUNHO: { label: 'Rascunho', tone: 'neutral' },
  CONFIRMADO: { label: 'Confirmado', tone: 'success' },
};

export function PlanQueueSection() {
  const { currentProfile } = useProfile();
  const allowed = canViewPlanQueue(currentProfile);
  const readOnly = !canConfirmProjectPlan(currentProfile);
  const [situacao, setSituacao] = useState<Situacao>('pendente');
  const [data, setData] = useState<PlanQueueResponse | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<PlanQueueItem | null>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  const sequence = useRef(0);

  const load = useCallback(async (keep = false) => {
    const mine = ++sequence.current;
    if (!keep) { setLoading(true); setData(null); }
    setFailure(null);
    try {
      const res = await fetch(`/api/cards/awaiting-plan?situacao=${situacao}`, { cache: 'no-store' });
      if (mine !== sequence.current) return;
      if (res.status === 403) { setFailure({ forbidden: true, message: 'Sem acesso à lista de planos' }); return; }
      if (!res.ok) { setFailure({ forbidden: false, message: 'Não foi possível carregar os Cards aguardando plano.' }); return; }
      setData((await res.json()) as PlanQueueResponse);
    } catch {
      if (mine === sequence.current) setFailure({ forbidden: false, message: 'Não foi possível carregar os Cards aguardando plano. Verifique a conexão.' });
    } finally {
      if (mine === sequence.current) setLoading(false);
    }
  }, [situacao]);

  useEffect(() => { if (allowed) void load(); }, [allowed, load]);

  if (!allowed) return null;

  const close = () => {
    const id = open?.cardId;
    setOpen(null);
    if (id) setTimeout(() => triggers.current[id]?.focus(), 0);
  };

  return (
    <section aria-labelledby="plan-queue-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="plan-queue-title" className="text-base font-semibold text-fg">
          Cards aguardando plano{data ? <span className="ml-2 text-sm font-normal text-fg-muted">({data.total})</span> : null}
        </h2>
        <div className="flex items-center gap-2">
          <label htmlFor="plan-queue-situacao" className="text-xs font-semibold text-fg-muted">Mostrar</label>
          <Select id="plan-queue-situacao" className="w-auto" value={situacao} onChange={(e) => setSituacao(e.target.value as Situacao)}>
            <option value="pendente">Pendentes</option>
            <option value="confirmado">Confirmados</option>
          </Select>
        </div>
      </div>

      {failure ? (
        failure.forbidden ? (
          <ErrorState tone="warning" title={failure.message} />
        ) : (
          <ErrorState
            title="Erro ao carregar"
            description={failure.message}
            action={<Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => void load()}>Tentar de novo</Button>}
          />
        )
      ) : loading || !data ? (
        <LoadingState label="Carregando Cards aguardando plano…" />
      ) : data.items.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nenhum Card aguardando plano" description={situacao === 'pendente' ? 'Todos os Cards em proposta já têm plano confirmado.' : 'Nenhum plano confirmado em Cards na etapa de proposta.'} />
      ) : (
        <>
          <ul className="space-y-2" aria-label="Cards aguardando plano">
            {data.items.map((item) => {
              const meta = STATE_LABEL[item.plan.state];
              return (
                <li key={item.cardId} className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface-raised p-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-fg break-words">{item.title}</p>
                    <p className="text-xs text-fg-muted break-words">
                      {item.client ?? 'Cliente não informado'} · {item.assigneeName ?? 'Sem responsável'} · {item.phaseName} · {item.daysInStage} {item.daysInStage === 1 ? 'dia' : 'dias'} na etapa
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Abrir plano de ${item.title}`}
                      ref={(el: HTMLButtonElement | null) => { triggers.current[item.cardId] = el; }}
                      onClick={() => setOpen(item)}
                    >
                      Abrir plano
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {data.hasMore && <p className="text-xs text-fg-muted">Mostrando {data.items.length} de {data.total}</p>}
        </>
      )}

      {open && (
        <Drawer onClose={close} title={`Plano de ${open.title}`} description={open.client ?? undefined}>
          <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-5">
            <ProjectPlanEditor cardId={open.cardId} readOnly={readOnly} onChanged={() => void load(true)} />
          </div>
        </Drawer>
      )}
    </section>
  );
}
