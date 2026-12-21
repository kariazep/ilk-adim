// features/registration-forms/components/ogrenci-bilgi-formu.tsx — G46 Dalga C
// Görev C1 Adım 3. Öğrenci Bilgi Formu — spec §5.2 ölçülü alt küme; sağlık
// bölümü rıza kapılı (E2). Etiketler `@shared/health` dizilerinden.
import { Alan, BolumBasligi, FormSayfasi, ImzaKutusu } from './form-sayfasi';
import type { KayitFormuProps } from './ek1-form';
import { REGISTRATION_FORMS_METIN, cinsiyetEtiketi, dipnotSatirlari, formatKayitTarihi, yakinlikEtiketi } from '../messages';
import { imzaSahibiSec } from '../secim';
import { HEALTH_ALLERGIES, HEALTH_ILLNESSES } from '@shared/health';

function alerjiEtiketi(slug: string): string {
  return HEALTH_ALLERGIES.find((a) => a.slug === slug)?.etiket ?? slug;
}

function hastalikEtiketi(slug: string): string {
  return HEALTH_ILLNESSES.find((h) => h.slug === slug)?.etiket ?? slug;
}

export function OgrenciBilgiFormu({ veri, cocuk, kampusEtiketi }: KayitFormuProps) {
  const O = REGISTRATION_FORMS_METIN.obf;
  const imza = imzaSahibiSec(cocuk.veliler);
  return (
    <FormSayfasi
      okul={veri.okul}
      kampusEtiketi={kampusEtiketi}
      baslik={O.baslik}
      testId="obf-form"
      dipnotSatirlari={dipnotSatirlari(veri, REGISTRATION_FORMS_METIN.tur['ogrenci-bilgi-formu'])}
    >
      <BolumBasligi>{O.ogrenci}</BolumBasligi>
      <Alan etiket={O.alanlar.adSoyad} deger={`${cocuk.ad} ${cocuk.soyad}`} />
      <Alan etiket={O.alanlar.dogumTarihi} deger={formatKayitTarihi(cocuk.dogumTarihi)} />
      <Alan etiket={O.alanlar.cinsiyet} deger={cinsiyetEtiketi(cocuk.cinsiyet)} />
      <Alan etiket={O.alanlar.sinif} deger={cocuk.sinif} />
      <Alan etiket={O.alanlar.kayitTarihi} deger={formatKayitTarihi(cocuk.kayitTarihi)} />
      <Alan etiket={O.alanlar.ozelEgitim} deger={cocuk.ozelEgitim ? O.evet : O.hayir} />
      <Alan
        etiket={O.alanlar.gelisDonus}
        deger={
          cocuk.gelisDonus === 'servis' && cocuk.servisGuzergahi
            ? `${O.gelis.servis} · ${cocuk.servisGuzergahi}`
            : O.gelis[cocuk.gelisDonus]
        }
      />

      <BolumBasligi>{O.veliler}</BolumBasligi>
      {cocuk.veliler.map((veli) => (
        <div key={veli.id} className="flex flex-col gap-1">
          <Alan etiket={O.alanlar.adSoyad} deger={veli.adSoyad} />
          <Alan etiket={O.alanlar.yakinlik} deger={yakinlikEtiketi(veli.yakinlik)} />
          <Alan etiket={O.alanlar.meslek} deger={veli.meslek} />
          <Alan etiket={O.alanlar.telefon} deger={veli.telefon} />
          <Alan etiket={O.alanlar.eposta} deger={veli.eposta} />
          <Alan etiket={O.alanlar.adres} deger={veli.adres} />
          {veli.yasalTemsilci ? (
            <p className="text-caption text-natural-text-muted">{O.alanlar.yasalTemsilci}</p>
          ) : null}
        </div>
      ))}

      <BolumBasligi>{O.kardesler}</BolumBasligi>
      {cocuk.kardesler.length === 0 ? (
        <p className="text-caption text-natural-text-muted">{O.kardesYok}</p>
      ) : (
        cocuk.kardesler.map((k, i) => (
          <p key={`${k.ad}-${i}`} className="text-body">{`${k.ad} (${k.dogumYili})`}</p>
        ))
      )}

      <BolumBasligi>{O.teslimYetkilileri}</BolumBasligi>
      {cocuk.teslimYetkilileri.length === 0 ? (
        <p className="text-caption text-natural-text-muted">{O.teslimYetkilisiYok}</p>
      ) : (
        cocuk.teslimYetkilileri.map((t, i) => (
          <p key={`${t.ad}-${i}`} className="text-body">{`${t.ad} — ${t.yakinlik} — ${t.telefon}`}</p>
        ))
      )}

      <BolumBasligi>{O.saglik}</BolumBasligi>
      {cocuk.saglikRizaDurumu !== 'gecerli' ? (
        <p data-testid="obf-riza-dipnot" className="text-caption text-natural-text-muted">
          {cocuk.saglikRizaDurumu === 'bayat' ? O.rizaBayat : O.rizaYok}
        </p>
      ) : !cocuk.saglik ? (
        <p className="text-caption text-natural-text-muted">{O.saglikYok}</p>
      ) : (
        <>
          <Alan etiket={O.alanlar.kanGrubu} deger={cocuk.saglik.kanGrubu} />
          <Alan etiket={O.alanlar.alerjiler} deger={cocuk.saglik.alerjiler.map(alerjiEtiketi).join(', ') || null} />
          <Alan etiket={O.alanlar.hastaliklar} deger={cocuk.saglik.hastaliklar.map(hastalikEtiketi).join(', ') || null} />
          <Alan etiket={O.alanlar.ilac} deger={cocuk.saglik.ilacNotu} />
          <Alan etiket={O.alanlar.diyet} deger={cocuk.saglik.diyetNotu} />
          <Alan etiket={O.alanlar.acilNot} deger={cocuk.saglik.acilNotu} />
          <Alan etiket={O.alanlar.ozelDurum} deger={cocuk.saglik.ozelDurum} />
        </>
      )}

      <p className="text-body">{O.beyan}</p>
      <ImzaKutusu
        etiket={O.veliImza}
        satirlar={[
          { etiket: O.alanlar.adSoyad, deger: imza?.adSoyad },
          { etiket: O.tarih, deger: formatKayitTarihi(veri.uretimTarihi) },
        ]}
      />
    </FormSayfasi>
  );
}
