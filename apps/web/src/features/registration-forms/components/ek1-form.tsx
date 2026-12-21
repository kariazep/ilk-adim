// features/registration-forms/components/ek1-form.tsx — G46 Dalga C Görev C1 Adım 2.
// EK-1 Acil Durumlarda Başvuru Formu — mevzuat eşleme: docs/superpowers/specs/
// 2026-09-12-g46-mevzuat-ekleri.md §EK-1 alan sırası.
import { Alan, BolumBasligi, FormSayfasi, ImzaKutusu } from './form-sayfasi';
import { EK1_SURUM, REGISTRATION_FORMS_METIN, dipnotSatirlari, formatKayitTarihi } from '../messages';
import { anneBabaSec, imzaSahibiSec, ucuncuSahisSec } from '../secim';
import type { KayitFormuCocuk, KayitFormuVerisi } from '../api';

export interface KayitFormuProps {
  veri: KayitFormuVerisi;
  cocuk: KayitFormuCocuk;
  kampusEtiketi?: string;
}

function KisiBlogu({
  baslik,
  kisi,
  yakinlik,
}: {
  baslik: string;
  kisi: { adSoyad: string; telefon: string; adres: string | null } | null;
  yakinlik?: string | null;
}) {
  const A = REGISTRATION_FORMS_METIN.ek1.alanlar;
  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
      <div className="flex flex-col gap-1">
        <BolumBasligi>{baslik}</BolumBasligi>
        <Alan etiket={A.adiSoyadi} deger={kisi?.adSoyad} />
        <Alan etiket={A.cepTelefonu} deger={kisi?.telefon} />
        {yakinlik !== undefined ? <Alan etiket={A.yakinlikDerecesi} deger={yakinlik} /> : null}
        <Alan etiket={A.evAdresi} deger={kisi?.adres} />
        <Alan etiket={A.evTelefonu} />
        <Alan etiket={A.isAdresi} />
        <Alan etiket={A.isTelefonu} />
      </div>
      <div className="flex gap-3 sm:flex-col">
        <div className="min-h-24 flex-1 border border-natural-border p-2 text-caption text-natural-text-muted">
          {REGISTRATION_FORMS_METIN.ek1.aciklamalar}
        </div>
        <div className="flex h-24 w-20 items-center justify-center border border-natural-border text-caption text-natural-text-muted">
          {REGISTRATION_FORMS_METIN.ek1.fotograf}
        </div>
      </div>
    </section>
  );
}

export function Ek1Form({ veri, cocuk, kampusEtiketi }: KayitFormuProps) {
  const E = REGISTRATION_FORMS_METIN.ek1;
  const { anne, baba } = anneBabaSec(cocuk.veliler);
  const ucuncu = ucuncuSahisSec(cocuk);
  const imza = imzaSahibiSec(cocuk.veliler);
  return (
    <FormSayfasi
      okul={veri.okul}
      kampusEtiketi={kampusEtiketi}
      baslik={E.baslik}
      testId="ek1-form"
      dipnotSatirlari={[...dipnotSatirlari(veri, EK1_SURUM), E.dipnot]}
    >
      <BolumBasligi>{E.cocugun}</BolumBasligi>
      <Alan etiket={E.adi} deger={cocuk.ad} />
      <Alan etiket={E.soyadi} deger={cocuk.soyad} />
      <h2 className="text-body font-semibold uppercase text-center">{E.adresBaslik}</h2>
      <KisiBlogu baslik={E.anne} kisi={anne} />
      <KisiBlogu baslik={E.baba} kisi={baba} />
      <KisiBlogu
        baslik={E.ucuncu}
        kisi={ucuncu && { adSoyad: ucuncu.ad, telefon: ucuncu.telefon, adres: ucuncu.adres }}
        yakinlik={ucuncu?.yakinlik ?? null}
      />
      <BolumBasligi>{E.gelisDonus}</BolumBasligi>
      <Alan etiket={E.gelis.aile} deger={cocuk.gelisDonus === 'aile' ? E.isaret : null} />
      <Alan etiket={E.gelis.servis} deger={cocuk.gelisDonus === 'servis' ? (cocuk.servisGuzergahi ?? E.isaret) : null} />
      <Alan etiket={E.gelis.diger} />
      <div className="flex justify-end">
        <ImzaKutusu
          etiket={E.velininImzasi}
          satirlar={[
            { etiket: E.adiSoyadi, deger: imza?.adSoyad },
            { etiket: REGISTRATION_FORMS_METIN.obf.tarih, deger: formatKayitTarihi(veri.uretimTarihi) },
          ]}
        />
      </div>
    </FormSayfasi>
  );
}
