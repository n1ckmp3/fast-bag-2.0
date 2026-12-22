import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';

const FLOW_STEPS = [
  { id: 1, label: 'Identificação' },
  { id: 2, label: 'Check-in' },
  { id: 3, label: 'Bagagens' },
  { id: 4, label: 'Conclusão' },
] as const;

export type FlowStepId = (typeof FLOW_STEPS)[number]['id'];

interface FlowIndicatorProps {
  /** Etapa atual do atendimento (1 = identificação … 4 = conclusão). */
  current: FlowStepId;
  className?: string;
}

/** Trilha compacta do atendimento no totem, com a etapa atual anunciada. */
export function FlowIndicator({ current, className }: FlowIndicatorProps) {
  return (
    <ol
      aria-label="Progresso do atendimento"
      className={cn('flex flex-wrap items-center gap-x-1.5 gap-y-1.5', className)}
    >
      {FLOW_STEPS.map((step, index) => {
        const state = step.id < current ? 'done' : step.id === current ? 'current' : 'upcoming';
        const isLast = index === FLOW_STEPS.length - 1;

        return (
          <li
            key={step.id}
            aria-current={state === 'current' ? 'step' : undefined}
            aria-label={`${step.id}. ${step.label}${state === 'current' ? ' (etapa atual)' : state === 'done' ? ' (concluída)' : ''}`}
            className="flex items-center gap-1.5"
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[9.5px] font-extrabold leading-none',
                state === 'current' && 'bg-ink text-brand',
                state === 'done' && 'bg-brand text-ink',
                state === 'upcoming' && 'border border-line bg-white text-muted',
              )}
            >
              {state === 'done' ? <Check className="size-3" strokeWidth={3.2} /> : step.id}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'hidden font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] sm:inline',
                state === 'current' ? 'text-ink' : 'text-muted',
              )}
            >
              {step.label}
            </span>
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  'mx-0.5 h-px w-3 sm:w-5',
                  step.id < current ? 'bg-brand-strong' : 'bg-line',
                )}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
