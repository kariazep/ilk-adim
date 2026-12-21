import { Button } from '../../../components/ui/button';
import { ONBOARDING_METIN } from '../messages';

// features/onboarding/components/success-step.tsx — sihirbazın kapanış
// ekranı (adım değil, durum makinesinin 'done' dalı). Kutlama başlığı
// ONBOARDING_METIN.basari.baslik'tır ("Okulunuz hazır.").

export interface SuccessStepProps {
  onGoToDashboard: () => void;
}

export function SuccessStep({ onGoToDashboard }: SuccessStepProps) {
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-title font-semibold text-natural-text">{ONBOARDING_METIN.basari.baslik}</h2>

      <Button type="button" onClick={onGoToDashboard} className="w-full">
        {ONBOARDING_METIN.basari.panelegit}
      </Button>
    </div>
  );
}
