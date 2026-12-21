// routes/dev/showcase/veri-paketi-section.tsx — G69-C/B Görev 2(d) (Sonnet-B),
// G69-D-1 (F-7, Sonnet-B) genişletmesi. yil-devri-section.tsx kalıbı AYNEN:
// TAMAMEN STATİK — hiçbir hook/sorgu YOK, tüm handler'lar no-op
// (`tests/ui/showcase.test.tsx` TÜM bölümleri aynı anda render eder, bölümün
// hook/sorgu içermemesi ZORUNLUDUR). Sergilenenler: `PersonelVeriPaketiEylemi`
// (Y5-3b: profil "Verilerim" kartı kalktı) + (G69-D-1) Sonnet-A'nın `OkulVeriPaketiBolumu`su İKİ durumda — SAF bileşen
// olduğu için (hook ÇAĞIRMAZ, tüm durum `durum: UseOkulPaketiSonuc` prop'undan
// gelir) elle kurulmuş sabit fikstürlerle güvenle sergilenebilir.
import type { ReactElement } from 'react';
import { PersonelVeriPaketiEylemi } from '../../../features/data-export/components/personel-veri-paketi-eylemi';
import { CocukVeriPaketiEylemi } from '../../../features/data-export/components/cocuk-veri-paketi-eylemi';
import { OkulVeriPaketiBolumu } from '../../../features/data-export/components/okul-veri-paketi-bolumu';
import { PAKET_KIMLIKLERI } from '../../../features/data-export/paketler';
import type { UseOkulPaketiSonuc } from '../../../features/data-export/use-okul-paketi';

const NOOP = (): void => {};

function varsayilanDurum(overrides: Partial<UseOkulPaketiSonuc> = {}): UseOkulPaketiSonuc {
  return {
    secim: { paketler: [...PAKET_KIMLIKLERI], hassas: { tckn: false, saglik: false } },
    secimGuncelle: NOOP,
    hassasOnay: false,
    hassasOnayGuncelle: NOOP,
    hassasAcik: false,
    indirebilir: true,
    ilerleme: null,
    indiriliyor: false,
    indir: NOOP,
    iptal: NOOP,
    ...overrides,
  };
}

// (a) hazır/varsayılan — tüm paketler işaretli, indirilebilir.
const OKUL_PAKETI_HAZIR = varsayilanDurum();

// (b) indiriliyor — ilerleme çubuğu + iptal düğmesi görünür.
const OKUL_PAKETI_INDIRILIYOR = varsayilanDurum({
  indiriliyor: true,
  indirebilir: false,
  ilerleme: { adim: 'ogrenciler', sayfaId: 'ogrenciler.children', yuzde: 40 },
});

export default function VeriPaketiSection(): ReactElement {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          &quot;Okul Veri Paketi&quot; bölümü (G69-D-1) — hazır/varsayılan ve indiriliyor durumu
          (katlanır bölüm, varsayılan kapalı).
        </p>
        <div className="flex flex-col gap-4">
          <OkulVeriPaketiBolumu durum={OKUL_PAKETI_HAZIR} />
          <OkulVeriPaketiBolumu durum={OKUL_PAKETI_INDIRILIYOR} />
        </div>
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          Personel listesindeki &quot;Veri paketini indir&quot; eylemi (onay diyaloğu).
        </p>
        <PersonelVeriPaketiEylemi
          personel={{ id: 'showcase-staff-1', name: 'Ayşe Yılmaz' }}
          onIndir={NOOP}
          indiriliyor={false}
        />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          Çocuk detayındaki &quot;Veri paketi (KVKK)&quot; eylemi (Y4-1) — hazır ve indiriliyor durumu
          (onay diyaloğu).
        </p>
        <div className="flex flex-wrap gap-2">
          <CocukVeriPaketiEylemi cocuk={{ id: 'showcase-child-1', ad: 'Zeynep Aydın' }} onIndir={NOOP} indiriliyor={false} />
          <CocukVeriPaketiEylemi cocuk={{ id: 'showcase-child-1', ad: 'Zeynep Aydın' }} onIndir={NOOP} indiriliyor />
        </div>
      </div>
    </div>
  );
}
