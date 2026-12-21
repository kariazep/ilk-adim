import { useEffect, useState } from 'react';
import { PRIORITY_FLAG_KEYS } from '@shared/lottery';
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
import { Alan, BolumBasligi, FormSayfasi, ImzaKutusu } from '../../registration-forms/components/form-sayfasi';
import { LOTTERY_METIN } from '../messages';

// features/lottery/components/bos-basvuru-formu-modal.tsx — Y4-5b F6 (K-Y4-3): veliye kâğıtta
// doldurtulan boş A4 başvuru formu. Kalıp privacy/components/riza-formu-modal.tsx: önizleme
// Dialog'da, yazdırma kopyası Dialog'un KARDEŞİ ve yalnız pencere açıkken, "Yazdır / PDF" anında
// DOM'da (F8 / print-alanlari bekçisi). A4 kabuk ve alan parçaları registration-forms
// `FormSayfasi` / `Alan` / `BolumBasligi` / `ImzaKutusu`; alan adları ekrandaki başvuru formunun
// anahtarlarından (`basvurular.form.alanlar`) gelir. Form boştur: veri çekmez, kayıt yazmaz.
const M = LOTTERY_METIN.bosBasvuruFormu;
const F = LOTTERY_METIN.basvurular.form;
const A = F.alanlar;

export interface BosBasvuruFormuModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  okulAdi: string;
  logoUrl: string | null;
}

export function BosBasvuruFormuModal({ open, onOpenChange, okulAdi, logoUrl }: BosBasvuruFormuModalProps) {
  const [yazdiriliyor, setYazdiriliyor] = useState(false);

  useEffect(() => {
    if (!yazdiriliyor) return;
    belgeAdiylaYazdir(M.belgeAdi);
    setYazdiriliyor(false);
  }, [yazdiriliyor]);

  const form = <BosBasvuruFormu okulAdi={okulAdi} logoUrl={logoUrl} />;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent size="lg" data-testid="bos-basvuru-formu-penceresi">
          <DialogHeader>
            <DialogTitle>{M.pencereBaslik}</DialogTitle>
            <DialogDescription>{M.pencereAciklama}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div
              data-testid="bos-basvuru-formu-onizleme"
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
        <div className="hidden print:block" data-print-area data-testid="bos-basvuru-formu-yazdirma">
          {form}
        </div>
      ) : null}
    </>
  );
}

function BosBasvuruFormu({ okulAdi, logoUrl }: { okulAdi: string; logoUrl: string | null }) {
  return (
    <FormSayfasi
      okul={{ ad: okulAdi, telefon: null, adres: null, sehir: null, logoUrl }}
      baslik={M.formBaslik}
      dipnotSatirlari={[M.dipnot]}
    >
      <section className="flex flex-col gap-3">
        <BolumBasligi>{M.bolumler.aday}</BolumBasligi>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Alan etiket={A.childFirstName.etiket} />
          <Alan etiket={A.childLastName.etiket} />
          <Alan etiket={A.birthDate.etiket} />
          <div className="flex flex-wrap items-center gap-4 text-body">
            <span className="text-natural-text-muted">{A.gender.etiket}:</span>
            <IsaretKutusu etiket={F.cinsiyetSecenekleri.female} />
            <IsaretKutusu etiket={F.cinsiyetSecenekleri.male} />
          </div>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <BolumBasligi>{M.bolumler.veli}</BolumBasligi>
        <Alan etiket={A.guardianName.etiket} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Alan etiket={A.guardianPhone.etiket} />
          <Alan etiket={A.guardianEmail.etiket} />
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <BolumBasligi>{M.bolumler.oncelik}</BolumBasligi>
        <p className="text-caption text-natural-text-muted">{M.isaretleyin}</p>
        <div className="flex flex-wrap gap-8">
          {PRIORITY_FLAG_KEYS.map((key) => (
            <IsaretKutusu key={key} etiket={LOTTERY_METIN.basvurular.oncelikBayraklari[key]} />
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <BolumBasligi>{M.bolumler.tercih}</BolumBasligi>
        <Alan etiket={A.preferredClassIds.etiket} />
        <Alan etiket={A.note.etiket} />
        <div className="h-6 border-b border-dotted border-natural-border" aria-hidden />
        <div className="h-6 border-b border-dotted border-natural-border" aria-hidden />
      </section>
      <section className="flex flex-col gap-3">
        <BolumBasligi>{M.bolumler.onaylar}</BolumBasligi>
        <p className="text-caption text-natural-text-muted">{M.isaretleyin}</p>
        <div className="flex flex-col gap-2">
          <IsaretKutusu etiket={A.consentKvkkAydinlatma.etiket} />
          <IsaretKutusu etiket={A.consentPhoto.etiket} />
          <IsaretKutusu etiket={A.consentHealthData.etiket} />
        </div>
      </section>
      <ImzaKutusu
        etiket={M.imza}
        satirlar={[{ etiket: A.guardianName.etiket }, { etiket: M.tarih }]}
      />
    </FormSayfasi>
  );
}

// Kâğıtta işaretlenecek boş kutu — ekranda etkileşimli değil (ham <input> yok); rıza formundaki
// `KutuSecenek` ile aynı görünüm.
function IsaretKutusu({ etiket }: { etiket: string }) {
  return (
    <span data-isaret-kutusu className="inline-flex items-center gap-2 text-body">
      <span className="inline-block size-5 shrink-0 border border-natural-border" aria-hidden />
      <span>{etiket}</span>
    </span>
  );
}
