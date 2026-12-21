import { cn } from '../../../lib/cn';

// features/onboarding/components/stepper.tsx — okul kurulum sihirbazının saf
// görsel adım göstergesi (Radix yok bu görevde). Etiket metinleri çağıran
// tarafından verilir (ONBOARDING_METIN.adimlar) — bileşen metin taşımaz,
// yalnız sırayı ve aktif adımı gösterir. `aria-current="step"` YALNIZ aktif
// adımın <li>'sinde — ekran okuyucu ilerlemeyi anons edebilsin diye.

export interface StepperProps {
  /** Sıradaki adım etiketleri (§10.7 metinleri çağıran taraf verir). */
  steps: string[];
  /** 0 tabanlı aktif adım indeksi. */
  currentStep: number;
  className?: string;
}

export function Stepper({ steps, currentStep, className }: StepperProps) {
  return (
    <ol className={cn('flex items-center gap-2', className)}>
      {steps.map((label, index) => {
        const isActive = index === currentStep;
        const isDone = index < currentStep;
        const isLast = index === steps.length - 1;
        return (
          <li
            key={label}
            aria-current={isActive ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full text-caption font-semibold',
                  isActive
                    ? 'bg-natural-sage text-natural-surface-raised'
                    : isDone
                      ? 'bg-natural-accent text-natural-surface-raised'
                      : 'border border-natural-border bg-natural-surface-raised text-natural-text-muted',
                )}
              >
                {index + 1}
              </span>
              <span
                className={cn(
                  'text-body',
                  isActive ? 'font-semibold text-natural-text' : 'text-natural-text-secondary',
                )}
              >
                {label}
              </span>
            </span>
            {isLast ? null : <span aria-hidden className="mx-1 h-px w-6 bg-natural-border" />}
          </li>
        );
      })}
    </ol>
  );
}
