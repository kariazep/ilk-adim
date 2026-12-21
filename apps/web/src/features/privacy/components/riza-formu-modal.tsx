import { useEffect, useState } from 'react';
import { Logo } from '../../../components/brand/Logo';
import { Button } from '../../../components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog';
import { belgeAdiylaYazdir } from '../../../lib/print';
import type { ConsentType, LegalTextRow } from '../api';
import { PRIVACY_METIN, formatIstanbul } from '../messages';

// features/privacy/components/riza-formu-modal.tsx — Y4-3 F4: ıslak imza için A4 rıza
// formu. Kalıp registration-forms/components/kayit-formu-modal.tsx: önizleme Dialog'da,
// yazdırma kopyası Dialog'un KARDEŞİ ve yalnız "Yazdır"a basıldığı an DOM'da
// (print-alanlari KVKK bekçisi: koşulsuz print alanı YASAK). A4 kabuk sınıfları
// form-sayfasi.tsx'ten kopyadır (başka özelliğin bileşeni ithal edilmez).
const M = PRIVACY_METIN.rizaFormu;

export interface RizaFormuModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  okulAdi: string;
  cocukAdi: string;
  tur: ConsentType;
  // Okulun bu tür için yürürlükteki (en son yayımlanan) metni.
  metin: LegalTextRow;
}

export function RizaFormuModal({ open, onOpenChange, okulAdi, cocukAdi, tur, metin }: RizaFormuModalProps) {
  const [yazdiriliyor, setYazdiriliyor] = useState(false);
  const turEtiketi = PRIVACY_METIN.turler[tur];

  useEffect(() => {
    if (!yazdiriliyor) return;
    belgeAdiylaYazdir(M.belgeAdi(turEtiketi, cocukAdi));
    setYazdiriliyor(false);
  }, [yazdiriliyor, turEtiketi, cocukAdi]);

  const form = <RizaFormuSayfasi okulAdi={okulAdi} cocukAdi={cocukAdi} turEtiketi={turEtiketi} metin={metin} />;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent size="lg" data-testid="riza-formu-penceresi">
          <DialogHeader>
            <DialogTitle>{M.pencereBaslik(turEtiketi)}</DialogTitle>
            <DialogDescription>{M.pencereAciklama}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div
              data-testid="riza-formu-onizleme"
              className="max-h-96 overflow-y-auto rounded-lg border border-natural-border-subtle"
            >
              {form}
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {M.kapat}
              </Button>
            </DialogClose>
            <Button type="button" onClick={() => setYazdiriliyor(true)}>
              {M.yazdir}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {open && yazdiriliyor ? (
        <div className="hidden print:block" data-print-area data-testid="riza-formu-yazdirma">
          {form}
        </div>
      ) : null}
    </>
  );
}

interface RizaFormuSayfasiProps {
  okulAdi: string;
  cocukAdi: string;
  turEtiketi: string;
  metin: LegalTextRow;
}

function RizaFormuSayfasi({ okulAdi, cocukAdi, turEtiketi, metin }: RizaFormuSayfasiProps) {
  return (
    <article
      data-print-yazi="serif"
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 bg-natural-surface-raised p-8 font-serif text-natural-text sm:p-12"
    >
      <header className="flex flex-col items-center gap-1 text-center">
        <Logo size={48} className="mb-1" />
        <p className="text-subtitle font-semibold">{okulAdi}</p>
      </header>
      <h2 className="border-b-2 border-double border-natural-border pb-2 text-center text-title font-semibold">
        {M.formBaslik(turEtiketi)}
      </h2>
      <p className="text-body">
        <span className="text-natural-text-muted">{M.ogrenci}: </span>
        <span className="font-semibold">{cocukAdi}</span>
      </p>
      <div className="flex flex-col gap-2">
        <p className="whitespace-pre-line text-body">{metin.icerik}</p>
        <p className="text-caption text-natural-text-muted">
          {M.metinSurumu(metin.surum, formatIstanbul(metin.yayinlandiAt))}
        </p>
      </div>
      <div className="flex flex-wrap gap-8 text-body">
        <KutuSecenek etiket={M.onayliyorum} />
        <KutuSecenek etiket={M.onaylamiyorum} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ImzaAlani etiket={M.veliAdSoyad} />
        <ImzaAlani etiket={M.tarih} />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-caption font-semibold text-natural-text-muted">{M.imza}</p>
        <div className="h-16 border border-natural-border" aria-hidden />
      </div>
    </article>
  );
}

// Kâğıtta işaretlenecek boş kutu — ekranda etkileşimli değil (ham <input> yok).
function KutuSecenek({ etiket }: { etiket: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-block size-5 border border-natural-border" aria-hidden />
      {etiket}
    </span>
  );
}

function ImzaAlani({ etiket }: { etiket: string }) {
  return (
    <div className="flex items-end gap-2 text-body">
      <span className="shrink-0 text-natural-text-muted">{etiket}:</span>
      <span className="min-h-6 min-w-0 flex-1 border-b border-dotted border-natural-border" aria-hidden />
    </div>
  );
}
