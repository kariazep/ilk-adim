// features/registration-forms/components/form-sayfasi.tsx — G46 Dalga C Görev C1 Adım 1.
// A4 kabuk + saf sunum yardımcıları (Alan, BolumBasligi, ImzaKutusu). Sınıflar
// mevcut resmî belge gövdesi kalıbından KOPYA (kaynak dosya import EDİLMEZ —
// plan Faz 0 'A4 kabuk sınıfları' kaydı, E7).
import type { ReactNode } from 'react';
import { Logo } from '../../../components/brand/Logo';
import { cn } from '../../../lib/cn';
import type { KayitFormuOkul } from '../api';

export interface FormSayfasiProps {
  okul: KayitFormuOkul;
  kampusEtiketi?: string;
  baslik: string;
  dipnotSatirlari: string[];
  testId?: string;
  children: ReactNode;
}

export function FormSayfasi({ okul, kampusEtiketi, baslik, dipnotSatirlari, testId, children }: FormSayfasiProps) {
  return (
    <article
      data-testid={testId}
      data-print-yazi="serif"
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 bg-natural-surface-raised p-8 font-serif text-natural-text sm:p-12"
    >
      <header className="flex flex-col items-center gap-1 text-center">
        {okul.logoUrl ? (
          <img src={okul.logoUrl} alt="" className="mb-1 size-12 object-contain" />
        ) : (
          <Logo size={48} className="mb-1" />
        )}
        <p className="text-subtitle font-semibold">{okul.ad}</p>
        {kampusEtiketi ? <p className="text-caption text-natural-text-muted">{kampusEtiketi}</p> : null}
        <p className="text-caption text-natural-text-muted">{[okul.adres, okul.telefon].filter(Boolean).join(' · ')}</p>
      </header>
      <h1 className="border-b-2 border-double border-natural-border pb-2 text-center text-title font-semibold uppercase">
        {baslik}
      </h1>
      {children}
      <footer className="border-t border-natural-border-subtle pt-2 text-caption text-natural-text-muted">
        {dipnotSatirlari.join(' · ')}
      </footer>
    </article>
  );
}

export function Alan({ etiket, deger }: { etiket: string; deger?: string | null }) {
  const bos = !deger;
  return (
    <div className="flex gap-2 text-body">
      <span className="shrink-0 text-natural-text-muted">{etiket}:</span>
      <span
        data-bos={bos ? 'true' : undefined}
        className={cn('min-w-0 flex-1', bos && 'border-b border-dotted border-natural-border')}
      >
        {bos ? ' ' : deger}
      </span>
    </div>
  );
}

export function BolumBasligi({ children }: { children: ReactNode }) {
  return (
    <h2 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">
      {children}
    </h2>
  );
}

export function ImzaKutusu({
  etiket,
  satirlar,
}: {
  etiket: string;
  satirlar: { etiket: string; deger?: string | null }[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-caption font-semibold uppercase text-natural-text-muted">{etiket}</p>
      {satirlar.map((s) => (
        <Alan key={s.etiket} etiket={s.etiket} deger={s.deger} />
      ))}
      <div className="mt-1 h-16 border border-natural-border" aria-hidden />
    </div>
  );
}
